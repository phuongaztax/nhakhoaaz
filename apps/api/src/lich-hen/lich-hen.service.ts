import {
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import type {
  KhungTrong,
  LichHen,
  LichHenDoiInput,
  LichHenHuyInput,
  LichHenTaoInput,
  LichNgay,
  TrangThaiLichHen,
} from '@nhakhoa/shared';
import { PHUT_MOI_KHUNG } from '@nhakhoa/shared';
import { sql, type Transaction } from 'kysely';
import { congPhut, gioHienTaiVN, homNayVN, khungDaQua } from '../common/thoi-gian.js';
import type { NguoiDungPhien } from '../common/xac-thuc.js';
import type { DB } from '../database/db.types.js';
import { type Db, KYSELY } from '../database/database.module.js';
import { truyVanLichHen } from './truy-van.js';

const CON_HIEU_LUC: TrangThaiLichHen[] = ['da_dat', 'da_xac_nhan'];

@Injectable()
export class LichHenService {
  constructor(@Inject(KYSELY) private readonly db: Db) {}

  // -------------------------------------------------------------------
  // Xem lịch theo ngày
  // -------------------------------------------------------------------
  async lichNgay(ngay: string): Promise<LichNgay> {
    const [mo, nghi, ghe, bacSiTruc, lich] = await Promise.all([
      this.db
        .selectFrom('gio_mo_cua')
        .select(['gio_mo', 'gio_dong'])
        .where('thu', '=', sql<number>`extract(dow from ${ngay}::date)::int`)
        .executeTakeFirst(),
      this.db.selectFrom('ngay_nghi').select('ly_do').where('ngay', '=', ngay).executeTakeFirst(),
      this.db.selectFrom('ghe').select(['id', 'ten']).where('dang_hoat_dong', '=', true).orderBy('id').execute(),
      this.db
        .selectFrom('ca_truc as c')
        .innerJoin('nhan_vien as nv', 'nv.id', 'c.nhan_vien_id')
        .select(['nv.id', 'nv.ho_ten', 'c.gio_bat_dau', 'c.gio_ket_thuc'])
        .where('c.ngay', '=', ngay)
        .where('nv.vai_tro', '=', 'bac_si')
        .orderBy('c.gio_bat_dau')
        .orderBy('nv.ho_ten')
        .execute(),
      truyVanLichHen(this.db).where('lh.ngay', '=', ngay).orderBy('lh.gio_bat_dau').orderBy('lh.ghe_id').execute(),
    ]);
    return {
      ngay,
      gio_mo: mo?.gio_mo ?? null,
      gio_dong: mo?.gio_dong ?? null,
      ngay_nghi: nghi?.ly_do ?? null,
      ghe,
      bac_si_truc: bacSiTruc,
      lich,
    };
  }

  // -------------------------------------------------------------------
  // UC01 — Tìm khung trống: bác sĩ có ca trực + chưa có lịch, còn ghế trống
  // -------------------------------------------------------------------
  async khungTrong(ngay: string, bacSiId?: number, benhNhanId?: number): Promise<KhungTrong[]> {
    const [mo, nghi, ghe, ca, daDat] = await Promise.all([
      this.db
        .selectFrom('gio_mo_cua')
        .select(['gio_mo', 'gio_dong'])
        .where('thu', '=', sql<number>`extract(dow from ${ngay}::date)::int`)
        .executeTakeFirst(),
      this.db.selectFrom('ngay_nghi').select('ngay').where('ngay', '=', ngay).executeTakeFirst(),
      this.db.selectFrom('ghe').select(['id', 'ten']).where('dang_hoat_dong', '=', true).orderBy('id').execute(),
      this.db
        .selectFrom('ca_truc as c')
        .innerJoin('nhan_vien as nv', 'nv.id', 'c.nhan_vien_id')
        .select(['nv.id', 'nv.ho_ten', 'c.gio_bat_dau', 'c.gio_ket_thuc'])
        .where('c.ngay', '=', ngay)
        .where('nv.vai_tro', '=', 'bac_si')
        .where('nv.dang_lam_viec', '=', true)
        .$if(bacSiId !== undefined, (qb) => qb.where('nv.id', '=', bacSiId!))
        .execute(),
      this.db
        .selectFrom('lich_hen')
        .select(['bac_si_id', 'ghe_id', 'gio_bat_dau', 'benh_nhan_id'])
        .where('ngay', '=', ngay)
        .where('trang_thai', '<>', 'da_huy')
        .execute(),
    ]);
    if (!mo || nghi) return [];

    const homNay = homNayVN();
    if (ngay < homNay) return [];
    const bayGio = gioHienTaiVN();

    const ketQua: KhungTrong[] = [];
    for (let gio = mo.gio_mo.slice(0, 5); congPhut(gio, PHUT_MOI_KHUNG) <= mo.gio_dong.slice(0, 5); gio = congPhut(gio, PHUT_MOI_KHUNG)) {
      if (ngay === homNay && congPhut(gio, PHUT_MOI_KHUNG) <= bayGio) continue;
      const ketThuc = congPhut(gio, PHUT_MOI_KHUNG);
      const datOKhung = daDat.filter((l) => l.gio_bat_dau.slice(0, 5) === gio);
      if (benhNhanId !== undefined && datOKhung.some((l) => l.benh_nhan_id === benhNhanId)) continue;
      const ghe_trong = ghe.filter((g) => !datOKhung.some((l) => l.ghe_id === g.id));
      const bac_si_trong = ca
        .filter((c) => c.gio_bat_dau.slice(0, 5) <= gio && c.gio_ket_thuc.slice(0, 5) >= ketThuc)
        .filter((c) => !datOKhung.some((l) => l.bac_si_id === c.id))
        .map((c) => ({ id: c.id, ho_ten: c.ho_ten }))
        .filter((b, i, arr) => arr.findIndex((x) => x.id === b.id) === i);
      if (ghe_trong.length && bac_si_trong.length) ketQua.push({ gio, ghe_trong, bac_si_trong });
    }
    return ketQua;
  }

  async layMot(id: number, db: Db | Transaction<DB> = this.db): Promise<LichHen> {
    const lh = await truyVanLichHen(db as Db).where('lh.id', '=', id).executeTakeFirst();
    if (!lh) throw new NotFoundException('Không tìm thấy lịch hẹn');
    return lh;
  }

  // -------------------------------------------------------------------
  // UC02 — Đặt lịch (lễ tân; bác sĩ hẹn tái khám cho chính mình — UC17)
  // -------------------------------------------------------------------
  async tao(input: LichHenTaoInput, nd: NguoiDungPhien): Promise<LichHen> {
    if (nd.vai_tro === 'bac_si' && input.bac_si_id !== nd.id) {
      throw new ForbiddenException('Bác sĩ chỉ hẹn lịch cho chính mình');
    }
    if (khungDaQua(input.ngay, input.gio_bat_dau)) {
      throw new UnprocessableEntityException('Khung giờ này đã qua');
    }
    return this.db.transaction().execute(async (trx) => {
      const bn = await trx
        .selectFrom('benh_nhan')
        .select(['id', 'luu_tru'])
        .where('id', '=', input.benh_nhan_id)
        .executeTakeFirst();
      if (!bn || bn.luu_tru) throw new NotFoundException('Không tìm thấy bệnh nhân');

      if (input.lieu_trinh_id !== undefined) {
        const lt = await trx
          .selectFrom('lieu_trinh')
          .select('id')
          .where('id', '=', input.lieu_trinh_id)
          .where('benh_nhan_id', '=', input.benh_nhan_id)
          .where('trang_thai', 'in', ['dang_lam', 'tam_dung'])
          .executeTakeFirst();
        if (!lt) throw new UnprocessableEntityException('Liệu trình không thuộc bệnh nhân hoặc đã kết thúc');
      }

      const gheId = input.ghe_id ?? (await this.chonGheTrong(trx, input.ngay, input.gio_bat_dau));
      const { id } = await trx
        .insertInto('lich_hen')
        .values({
          benh_nhan_id: input.benh_nhan_id,
          bac_si_id: input.bac_si_id,
          ghe_id: gheId,
          ngay: input.ngay,
          gio_bat_dau: input.gio_bat_dau,
          dich_vu_du_kien_id: input.dich_vu_du_kien_id ?? null,
          noi_dung: input.noi_dung ?? null,
          lieu_trinh_id: input.lieu_trinh_id ?? null,
          la_khach_vang_lai: input.la_khach_vang_lai ?? false,
          created_by: nd.id,
        })
        .returning('id')
        .executeTakeFirstOrThrow();
      return this.layMot(id, trx);
    });
  }

  // -------------------------------------------------------------------
  // UC03 — Đổi lịch
  // -------------------------------------------------------------------
  async doi(id: number, input: LichHenDoiInput): Promise<LichHen> {
    if (khungDaQua(input.ngay, input.gio_bat_dau)) {
      throw new UnprocessableEntityException('Khung giờ mới đã qua');
    }
    return this.db.transaction().execute(async (trx) => {
      const lh = await this.khoaLich(trx, id);
      if (!CON_HIEU_LUC.includes(lh.trang_thai)) {
        throw new ConflictException('Chỉ đổi được lịch đang chờ (đã đặt / đã xác nhận)');
      }
      const gheId = input.ghe_id ?? (await this.chonGheTrong(trx, input.ngay, input.gio_bat_dau, id));
      const doiGio = lh.ngay !== input.ngay || lh.gio_bat_dau.slice(0, 5) !== input.gio_bat_dau;
      await trx
        .updateTable('lich_hen')
        .set({
          bac_si_id: input.bac_si_id,
          ghe_id: gheId,
          ngay: input.ngay,
          gio_bat_dau: input.gio_bat_dau,
          // Đổi giờ thì cần xác nhận lại với khách
          trang_thai: doiGio ? 'da_dat' : lh.trang_thai,
        })
        .where('id', '=', id)
        .execute();
      return this.layMot(id, trx);
    });
  }

  // -------------------------------------------------------------------
  // UC04 — Hủy lịch: lý do, ai hủy, lúc nào, người ghi nhận
  // -------------------------------------------------------------------
  async huy(id: number, input: LichHenHuyInput, nd: NguoiDungPhien): Promise<LichHen> {
    return this.db.transaction().execute(async (trx) => {
      const lh = await this.khoaLich(trx, id);
      if (!CON_HIEU_LUC.includes(lh.trang_thai)) {
        throw new ConflictException('Chỉ hủy được lịch đang chờ (đã đặt / đã xác nhận)');
      }
      await trx
        .updateTable('lich_hen')
        .set({
          trang_thai: 'da_huy',
          huy_luc: sql`now()`,
          ben_huy: input.ben_huy,
          ly_do_huy_id: input.ly_do_huy_id,
          ly_do_huy_ghi_chu: input.ghi_chu ?? null,
          nguoi_ghi_nhan_huy_id: nd.id,
        })
        .where('id', '=', id)
        .execute();
      return this.layMot(id, trx);
    });
  }

  // -------------------------------------------------------------------
  // UC09 — Tiếp đón (khách đã đến)
  // -------------------------------------------------------------------
  async tiepDon(id: number): Promise<LichHen> {
    return this.db.transaction().execute(async (trx) => {
      const lh = await this.khoaLich(trx, id);
      if (!CON_HIEU_LUC.includes(lh.trang_thai)) throw new ConflictException('Lịch hẹn không ở trạng thái chờ');
      if (lh.ngay !== homNayVN()) throw new UnprocessableEntityException('Chỉ tiếp đón lịch hẹn của hôm nay');
      await trx.updateTable('lich_hen').set({ trang_thai: 'da_den' }).where('id', '=', id).execute();
      return this.layMot(id, trx);
    });
  }

  async khongDen(id: number): Promise<LichHen> {
    return this.db.transaction().execute(async (trx) => {
      const lh = await this.khoaLich(trx, id);
      if (!CON_HIEU_LUC.includes(lh.trang_thai)) throw new ConflictException('Lịch hẹn không ở trạng thái chờ');
      const bayGio = homNayVN();
      if (lh.ngay > bayGio || (lh.ngay === bayGio && lh.gio_bat_dau.slice(0, 5) > gioHienTaiVN())) {
        throw new UnprocessableEntityException('Chưa tới giờ hẹn');
      }
      await trx.updateTable('lich_hen').set({ trang_thai: 'khong_den' }).where('id', '=', id).execute();
      return this.layMot(id, trx);
    });
  }

  // -------------------------------------------------------------------
  private async khoaLich(trx: Transaction<DB>, id: number) {
    const lh = await trx
      .selectFrom('lich_hen')
      .select(['id', 'trang_thai', 'ngay', 'gio_bat_dau'])
      .where('id', '=', id)
      .forUpdate()
      .executeTakeFirst();
    if (!lh) throw new NotFoundException('Không tìm thấy lịch hẹn');
    return lh;
  }

  /** Ghế trống có số nhỏ nhất ở khung giờ (bỏ qua chính lịch đang đổi) */
  private async chonGheTrong(trx: Transaction<DB>, ngay: string, gio: string, boQuaLichId?: number): Promise<number> {
    const ghe = await trx
      .selectFrom('ghe as g')
      .select('g.id')
      .where('g.dang_hoat_dong', '=', true)
      .where((eb) =>
        eb.not(
          eb.exists(
            eb
              .selectFrom('lich_hen as l')
              .select('l.id')
              .whereRef('l.ghe_id', '=', 'g.id')
              .where('l.ngay', '=', ngay)
              .where('l.gio_bat_dau', '=', gio)
              .where('l.trang_thai', '<>', 'da_huy')
              .$if(boQuaLichId !== undefined, (qb) => qb.where('l.id', '<>', boQuaLichId!)),
          ),
        ),
      )
      .orderBy('g.id')
      .executeTakeFirst();
    if (!ghe) throw new ConflictException('Khung giờ này đã hết ghế trống');
    return ghe.id;
  }
}
