import {
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import type {
  DongDieuTriInput,
  DonThuocInput,
  LichHen,
  LieuTrinh,
  LieuTrinhTaoInput,
  PhieuChiTiet,
  PhieuSuaInput,
  VatTuSuDungInput,
} from '@nhakhoa/shared';
import { sql, type Transaction } from 'kysely';
import type { NguoiDungPhien } from '../common/xac-thuc.js';
import type { DB } from '../database/db.types.js';
import { type Db, KYSELY } from '../database/database.module.js';
import { truyVanLichHen } from '../lich-hen/truy-van.js';
import { truyVanLieuTrinh } from './truy-van.js';

@Injectable()
export class KhamService {
  constructor(@Inject(KYSELY) private readonly db: Db) {}

  /** Hàng chờ của bác sĩ trong ngày: khách đã đến / đang khám. Quản lý thấy tất cả. */
  async hangCho(ngay: string, nd: NguoiDungPhien): Promise<LichHen[]> {
    return truyVanLichHen(this.db)
      .where('lh.ngay', '=', ngay)
      .where('lh.trang_thai', 'in', ['da_den', 'da_kham'])
      .$if(nd.vai_tro === 'bac_si', (qb) => qb.where('lh.bac_si_id', '=', nd.id))
      .orderBy('lh.gio_bat_dau')
      .execute();
  }

  // -------------------------------------------------------------------
  // UC12 — Lập phiếu từ lịch hẹn đã tiếp đón
  // -------------------------------------------------------------------
  async taoPhieu(lichHenId: number, nd: NguoiDungPhien): Promise<PhieuChiTiet> {
    const phieuId = await this.db.transaction().execute(async (trx) => {
      const lh = await trx
        .selectFrom('lich_hen')
        .select(['id', 'trang_thai', 'bac_si_id', 'benh_nhan_id', 'ghe_id'])
        .where('id', '=', lichHenId)
        .forUpdate()
        .executeTakeFirst();
      if (!lh) throw new NotFoundException('Không tìm thấy lịch hẹn');
      const daCo = await trx.selectFrom('phieu_dieu_tri').select('id').where('lich_hen_id', '=', lichHenId).executeTakeFirst();
      if (daCo) return daCo.id;
      if (lh.trang_thai !== 'da_den') throw new ConflictException('Lễ tân chưa tiếp đón lịch hẹn này');
      if (nd.vai_tro === 'bac_si' && lh.bac_si_id !== nd.id) {
        throw new ForbiddenException('Lịch hẹn này của bác sĩ khác');
      }
      const { id } = await trx
        .insertInto('phieu_dieu_tri')
        .values({
          lich_hen_id: lichHenId,
          benh_nhan_id: lh.benh_nhan_id,
          ghe_id: lh.ghe_id,
          bac_si_chinh_id: lh.bac_si_id,
          created_by: nd.id,
          updated_by: nd.id,
        })
        .returning('id')
        .executeTakeFirstOrThrow();
      return id;
    });
    return this.chiTiet(phieuId);
  }

  async chiTiet(phieuId: number): Promise<PhieuChiTiet> {
    const p = await this.db
      .selectFrom('phieu_dieu_tri as p')
      .innerJoin('benh_nhan as bn', 'bn.id', 'p.benh_nhan_id')
      .innerJoin('ghe as g', 'g.id', 'p.ghe_id')
      .innerJoin('nhan_vien as bs', 'bs.id', 'p.bac_si_chinh_id')
      .select([
        'p.id',
        'p.lich_hen_id',
        'p.benh_nhan_id',
        'bn.ma_benh_nhan',
        'bn.ho_ten',
        'bn.nam_sinh',
        'bn.gioi_tinh',
        'bn.so_dien_thoai',
        'bn.di_ung',
        'bn.tien_su_benh',
        'g.ten as ghe_ten',
        'p.bac_si_chinh_id',
        'bs.ho_ten as bac_si_chinh_ten',
        'p.thoi_gian_kham',
        'p.chan_doan',
        'p.ghi_chu',
        'p.hoan_tat_luc',
        'p.phien_ban',
      ])
      .where('p.id', '=', phieuId)
      .executeTakeFirst();
    if (!p) throw new NotFoundException('Không tìm thấy phiếu điều trị');

    const [bac_si, dong, thuoc, vat_tu, lich_su_sua, hoaDon, lieu_trinh_mo] = await Promise.all([
      this.db
        .selectFrom('phieu_dieu_tri_bac_si as pb')
        .innerJoin('nhan_vien as nv', 'nv.id', 'pb.bac_si_id')
        .select(['nv.id', 'nv.ho_ten', 'pb.vai_tro'])
        .where('pb.phieu_id', '=', phieuId)
        .orderBy('pb.vai_tro')
        .execute(),
      this.db
        .selectFrom('chi_tiet_dieu_tri as c')
        .innerJoin('danh_muc_dich_vu as dv', 'dv.id', 'c.dich_vu_id')
        .innerJoin('nhan_vien as nv', 'nv.id', 'c.bac_si_thuc_hien_id')
        .leftJoin('lieu_trinh as lt', 'lt.id', 'c.lieu_trinh_id')
        .select([
          'c.id',
          'c.dich_vu_id',
          'dv.ten as dich_vu_ten',
          'c.pham_vi',
          'c.so_rang',
          'c.bac_si_thuc_hien_id',
          'nv.ho_ten as bac_si_ten',
          'c.lieu_trinh_id',
          'lt.ten as lieu_trinh_ten',
          'c.buoi_thu',
          'c.so_luong',
          'c.ghi_chu',
        ])
        .where('c.phieu_id', '=', phieuId)
        .orderBy('c.id')
        .execute(),
      this.db
        .selectFrom('don_thuoc as d')
        .innerJoin('mat_hang as m', 'm.id', 'd.mat_hang_id')
        .select(['d.id', 'd.mat_hang_id', 'm.ten', 'm.don_vi_tinh', 'd.lieu_dung', 'd.so_luong', 'd.ghi_chu'])
        .where('d.phieu_id', '=', phieuId)
        .orderBy('d.id')
        .execute(),
      this.db
        .selectFrom('vat_tu_su_dung as v')
        .innerJoin('mat_hang as m', 'm.id', 'v.mat_hang_id')
        .leftJoin('chi_tiet_dieu_tri as c', 'c.id', 'v.chi_tiet_dieu_tri_id')
        .leftJoin('danh_muc_dich_vu as dv', 'dv.id', 'c.dich_vu_id')
        .select(['v.id', 'v.mat_hang_id', 'm.ten', 'm.don_vi_tinh', 'v.so_luong', 'v.tu_dinh_muc', 'dv.ten as dich_vu_ten'])
        .where('v.phieu_id', '=', phieuId)
        .orderBy('v.tu_dinh_muc', 'desc')
        .orderBy('v.id')
        .execute(),
      this.db
        .selectFrom('lich_su_phieu_dieu_tri as l')
        .innerJoin('nhan_vien as nv', 'nv.id', 'l.sua_boi')
        .select(['l.phien_ban', 'nv.ho_ten as sua_boi_ten', 'l.sua_luc', 'l.ly_do_sua'])
        .where('l.phieu_id', '=', phieuId)
        .orderBy('l.phien_ban', 'desc')
        .execute(),
      this.hoaDonCuaPhieu(this.db, phieuId),
      truyVanLieuTrinh(this.db)
        .where('lt.benh_nhan_id', '=', p.benh_nhan_id)
        .where('lt.trang_thai', 'in', ['dang_lam', 'tam_dung'])
        .execute(),
    ]);

    return {
      id: p.id,
      lich_hen_id: p.lich_hen_id,
      benh_nhan: {
        id: p.benh_nhan_id,
        ma_benh_nhan: p.ma_benh_nhan as string,
        ho_ten: p.ho_ten,
        nam_sinh: p.nam_sinh,
        gioi_tinh: p.gioi_tinh,
        so_dien_thoai: p.so_dien_thoai,
        di_ung: p.di_ung,
        tien_su_benh: p.tien_su_benh,
      },
      ghe_ten: p.ghe_ten,
      bac_si_chinh_id: p.bac_si_chinh_id,
      bac_si_chinh_ten: p.bac_si_chinh_ten,
      thoi_gian_kham: p.thoi_gian_kham,
      chan_doan: p.chan_doan,
      ghi_chu: p.ghi_chu,
      hoan_tat_luc: p.hoan_tat_luc,
      phien_ban: p.phien_ban,
      bac_si,
      dong,
      thuoc,
      vat_tu,
      lich_su_sua,
      hoa_don_id: hoaDon?.id ?? null,
      lieu_trinh_mo,
    };
  }

  // -------------------------------------------------------------------
  // Sửa thông tin chung của phiếu (chẩn đoán, ghi chú)
  // -------------------------------------------------------------------
  async sua(phieuId: number, input: PhieuSuaInput, nd: NguoiDungPhien): Promise<PhieuChiTiet> {
    await this.db.transaction().execute(async (trx) => {
      await this.moSua(trx, phieuId, nd, input.ly_do_sua);
      const thayDoi: { chan_doan?: string | null; ghi_chu?: string | null } = {};
      if (input.chan_doan !== undefined) thayDoi.chan_doan = input.chan_doan || null;
      if (input.ghi_chu !== undefined) thayDoi.ghi_chu = input.ghi_chu || null;
      if (Object.keys(thayDoi).length) {
        await trx.updateTable('phieu_dieu_tri').set(thayDoi).where('id', '=', phieuId).execute();
      }
    });
    return this.chiTiet(phieuId);
  }

  // -------------------------------------------------------------------
  // UC13 / UC15 — Thêm dòng dịch vụ (theo răng, có thể thuộc liệu trình)
  // -------------------------------------------------------------------
  async themDong(phieuId: number, input: DongDieuTriInput, nd: NguoiDungPhien): Promise<PhieuChiTiet> {
    await this.db.transaction().execute(async (trx) => {
      const p = await this.moSua(trx, phieuId, nd, input.ly_do_sua);

      const dv = await trx
        .selectFrom('danh_muc_dich_vu')
        .select(['id', 'ten', 'theo_rang', 'la_goi_lieu_trinh', 'dang_su_dung'])
        .where('id', '=', input.dich_vu_id)
        .executeTakeFirst();
      if (!dv || !dv.dang_su_dung) throw new UnprocessableEntityException('Dịch vụ không tồn tại hoặc đã ngừng');
      if (dv.theo_rang && input.pham_vi !== 'rang') {
        throw new UnprocessableEntityException(`"${dv.ten}" làm theo từng răng — chọn số răng`);
      }
      if (!dv.theo_rang && input.pham_vi === 'rang') {
        throw new UnprocessableEntityException(`"${dv.ten}" không làm theo răng — chọn phạm vi khác`);
      }
      if (dv.la_goi_lieu_trinh && input.lieu_trinh_id === undefined) {
        throw new UnprocessableEntityException(`"${dv.ten}" là gói liệu trình — chọn hoặc tạo liệu trình trước`);
      }
      if (input.lieu_trinh_id !== undefined) {
        const lt = await trx
          .selectFrom('lieu_trinh')
          .select('id')
          .where('id', '=', input.lieu_trinh_id)
          .where('benh_nhan_id', '=', p.benh_nhan_id)
          .where('trang_thai', 'in', ['dang_lam', 'tam_dung'])
          .executeTakeFirst();
        if (!lt) throw new UnprocessableEntityException('Liệu trình không thuộc bệnh nhân hoặc đã kết thúc');
      } else {
        await this.chanNeuDaLapHoaDon(trx, phieuId);
      }
      await this.kiemTraBacSi(trx, input.bac_si_thuc_hien_id);

      await trx
        .insertInto('chi_tiet_dieu_tri')
        .values({
          phieu_id: phieuId,
          dich_vu_id: input.dich_vu_id,
          pham_vi: input.pham_vi,
          so_rang: input.so_rang ?? null,
          bac_si_thuc_hien_id: input.bac_si_thuc_hien_id,
          lieu_trinh_id: input.lieu_trinh_id ?? null,
          so_luong: input.so_luong,
          ghi_chu: input.ghi_chu ?? null,
        })
        .execute();
    });
    return this.chiTiet(phieuId);
  }

  async xoaDong(phieuId: number, dongId: number, lyDoSua: string | undefined, nd: NguoiDungPhien): Promise<PhieuChiTiet> {
    await this.db.transaction().execute(async (trx) => {
      await this.moSua(trx, phieuId, nd, lyDoSua);
      const dong = await trx
        .selectFrom('chi_tiet_dieu_tri')
        .select(['id', 'lieu_trinh_id'])
        .where('id', '=', dongId)
        .where('phieu_id', '=', phieuId)
        .executeTakeFirst();
      if (!dong) throw new NotFoundException('Không tìm thấy dòng dịch vụ');
      if (dong.lieu_trinh_id === null) await this.chanNeuDaLapHoaDon(trx, phieuId);
      await trx.deleteFrom('chi_tiet_dieu_tri').where('id', '=', dongId).execute();
    });
    return this.chiTiet(phieuId);
  }

  // -------------------------------------------------------------------
  // UC14 — Kê đơn thuốc (trigger trừ kho)
  // -------------------------------------------------------------------
  async themThuoc(phieuId: number, input: DonThuocInput, nd: NguoiDungPhien): Promise<PhieuChiTiet> {
    await this.db.transaction().execute(async (trx) => {
      await this.moSua(trx, phieuId, nd, input.ly_do_sua);
      await this.chanNeuDaLapHoaDon(trx, phieuId);
      const thuoc = await trx
        .selectFrom('mat_hang')
        .select('id')
        .where('id', '=', input.mat_hang_id)
        .where('loai', '=', 'thuoc')
        .where('dang_su_dung', '=', true)
        .executeTakeFirst();
      if (!thuoc) throw new UnprocessableEntityException('Thuốc không tồn tại hoặc đã ngừng');
      await trx
        .insertInto('don_thuoc')
        .values({
          phieu_id: phieuId,
          mat_hang_id: input.mat_hang_id,
          lieu_dung: input.lieu_dung,
          so_luong: input.so_luong,
          ghi_chu: input.ghi_chu ?? null,
        })
        .execute();
    });
    return this.chiTiet(phieuId);
  }

  async xoaThuoc(phieuId: number, thuocId: number, lyDoSua: string | undefined, nd: NguoiDungPhien): Promise<PhieuChiTiet> {
    await this.db.transaction().execute(async (trx) => {
      await this.moSua(trx, phieuId, nd, lyDoSua);
      await this.chanNeuDaLapHoaDon(trx, phieuId);
      const { numDeletedRows } = await trx
        .deleteFrom('don_thuoc')
        .where('id', '=', thuocId)
        .where('phieu_id', '=', phieuId)
        .executeTakeFirst();
      if (!numDeletedRows) throw new NotFoundException('Không tìm thấy thuốc trong đơn');
    });
    return this.chiTiet(phieuId);
  }

  // -------------------------------------------------------------------
  // UC16 — Vật tư dùng thêm (trigger trừ kho, cảnh báo dưới ngưỡng UC28).
  // Vật tư không tính tiền nên không bị chặn khi đã lập hóa đơn.
  // -------------------------------------------------------------------
  async themVatTu(phieuId: number, input: VatTuSuDungInput, nd: NguoiDungPhien): Promise<PhieuChiTiet> {
    await this.db.transaction().execute(async (trx) => {
      await this.moSua(trx, phieuId, nd, input.ly_do_sua);
      const vt = await trx
        .selectFrom('mat_hang')
        .select('id')
        .where('id', '=', input.mat_hang_id)
        .where('loai', '=', 'vat_tu')
        .where('dang_su_dung', '=', true)
        .executeTakeFirst();
      if (!vt) throw new UnprocessableEntityException('Vật tư không tồn tại hoặc đã ngừng');
      await trx
        .insertInto('vat_tu_su_dung')
        .values({ phieu_id: phieuId, mat_hang_id: input.mat_hang_id, so_luong: input.so_luong, tu_dinh_muc: false })
        .execute();
    });
    return this.chiTiet(phieuId);
  }

  /** Bỏ một dòng vật tư (kể cả dòng tự trừ theo định mức khi thực tế không dùng — GĐ-12) → hoàn kho */
  async xoaVatTu(phieuId: number, vatTuId: number, lyDoSua: string | undefined, nd: NguoiDungPhien): Promise<PhieuChiTiet> {
    await this.db.transaction().execute(async (trx) => {
      await this.moSua(trx, phieuId, nd, lyDoSua);
      const { numDeletedRows } = await trx
        .deleteFrom('vat_tu_su_dung')
        .where('id', '=', vatTuId)
        .where('phieu_id', '=', phieuId)
        .executeTakeFirst();
      if (!numDeletedRows) throw new NotFoundException('Không tìm thấy vật tư trong phiếu');
    });
    return this.chiTiet(phieuId);
  }

  /** Chốt phiếu: từ đây mọi sửa đổi đều lưu vết (QĐ-10) */
  async hoanTat(phieuId: number, nd: NguoiDungPhien): Promise<PhieuChiTiet> {
    await this.db.transaction().execute(async (trx) => {
      const p = await this.khoaPhieu(trx, phieuId);
      if (p.hoan_tat_luc) throw new ConflictException('Phiếu đã hoàn tất');
      const { n } = await trx
        .selectFrom('chi_tiet_dieu_tri')
        .select((eb) => eb.fn.countAll<number>().as('n'))
        .where('phieu_id', '=', phieuId)
        .executeTakeFirstOrThrow();
      if (!n) throw new UnprocessableEntityException('Phiếu chưa có dòng dịch vụ nào');
      await trx
        .updateTable('phieu_dieu_tri')
        .set({ hoan_tat_luc: sql`now()`, updated_by: nd.id })
        .where('id', '=', phieuId)
        .execute();
    });
    return this.chiTiet(phieuId);
  }

  // -------------------------------------------------------------------
  // Liệu trình mới (niềng, implant…) — tạo luôn hóa đơn liệu trình (GĐ-10)
  // -------------------------------------------------------------------
  async taoLieuTrinh(input: LieuTrinhTaoInput, nd: NguoiDungPhien): Promise<LieuTrinh> {
    const id = await this.db.transaction().execute(async (trx) => {
      const dv = await trx
        .selectFrom('danh_muc_dich_vu')
        .select(['id', 'la_goi_lieu_trinh'])
        .where('id', '=', input.dich_vu_id)
        .executeTakeFirst();
      if (!dv?.la_goi_lieu_trinh) throw new UnprocessableEntityException('Dịch vụ này không phải gói liệu trình');
      await this.kiemTraBacSi(trx, input.bac_si_phu_trach_id);
      const lt = await trx
        .insertInto('lieu_trinh')
        .values({
          benh_nhan_id: input.benh_nhan_id,
          dich_vu_id: input.dich_vu_id,
          bac_si_phu_trach_id: input.bac_si_phu_trach_id,
          ten: input.ten,
          tong_gia: input.tong_gia,
          so_buoi_du_kien: input.so_buoi_du_kien,
          ghi_chu: input.ghi_chu ?? null,
          created_by: nd.id,
        })
        .returning('id')
        .executeTakeFirstOrThrow();
      await sql`select fn_lap_hoa_don_lieu_trinh(${lt.id}::bigint, ${nd.id}::bigint)`.execute(trx);
      return lt.id;
    });
    return truyVanLieuTrinh(this.db).where('lt.id', '=', id).executeTakeFirstOrThrow();
  }

  // -------------------------------------------------------------------
  private async khoaPhieu(trx: Transaction<DB>, phieuId: number) {
    const p = await trx
      .selectFrom('phieu_dieu_tri')
      .select(['id', 'benh_nhan_id', 'hoan_tat_luc'])
      .where('id', '=', phieuId)
      .forUpdate()
      .executeTakeFirst();
    if (!p) throw new NotFoundException('Không tìm thấy phiếu điều trị');
    return p;
  }

  /**
   * "Mở sửa" phiếu trong transaction hiện tại. Phiếu đã hoàn tất bắt buộc có lý do;
   * UPDATE này kích hoạt trigger chụp phiên bản cũ vào lich_su_phieu_dieu_tri (QĐ-07, QĐ-10).
   */
  private async moSua(trx: Transaction<DB>, phieuId: number, nd: NguoiDungPhien, lyDoSua?: string) {
    const p = await this.khoaPhieu(trx, phieuId);
    if (p.hoan_tat_luc && !lyDoSua) {
      throw new UnprocessableEntityException('Phiếu đã hoàn tất — nhập lý do sửa');
    }
    await trx
      .updateTable('phieu_dieu_tri')
      .set({ updated_by: nd.id, ...(p.hoan_tat_luc ? { ly_do_sua: lyDoSua } : {}) })
      .where('id', '=', phieuId)
      .execute();
    return p;
  }

  private async hoaDonCuaPhieu(db: Db | Transaction<DB>, phieuId: number) {
    return (db as Db)
      .selectFrom('hoa_don')
      .select('id')
      .where('phieu_dieu_tri_id', '=', phieuId)
      .where('trang_thai', '=', 'hieu_luc')
      .executeTakeFirst();
  }

  /** Hóa đơn giữ nguyên giá lúc lập (QĐ-04) → đổi việc tính tiền phải hủy hóa đơn trước */
  private async chanNeuDaLapHoaDon(trx: Transaction<DB>, phieuId: number) {
    if (await this.hoaDonCuaPhieu(trx, phieuId)) {
      throw new ConflictException(
        'Phiếu đã lập hóa đơn — muốn đổi dịch vụ/thuốc thì hủy hóa đơn trước (chỉ hủy được khi chưa thu tiền)',
      );
    }
  }

  private async kiemTraBacSi(trx: Transaction<DB>, bacSiId: number) {
    const bs = await trx
      .selectFrom('nhan_vien')
      .select('id')
      .where('id', '=', bacSiId)
      .where('vai_tro', '=', 'bac_si')
      .executeTakeFirst();
    if (!bs) throw new UnprocessableEntityException('Người thực hiện phải là bác sĩ');
  }
}
