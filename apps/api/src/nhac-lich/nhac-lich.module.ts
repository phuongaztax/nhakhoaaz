import {
  Body,
  ConflictException,
  Controller,
  Get,
  HttpCode,
  Inject,
  Injectable,
  Module,
  NotFoundException,
  Param,
  Post,
  Query,
  ServiceUnavailableException,
} from '@nestjs/common';
import {
  id,
  type NhacLichDong,
  nhacLichSchema,
  type NhacLichInput,
  ngaySchema,
  smsThatBaiSchema,
  type TinNhanSms,
  type TrangThaiNhaCungCapSms,
} from '@nhakhoa/shared';
import { sql } from 'kysely';
import { ChoPhep, NguoiDungHienTai, type NguoiDungPhien } from '../common/xac-thuc.js';
import { type Db, KYSELY } from '../database/database.module.js';
import { truyVanLichHen } from '../lich-hen/truy-van.js';
import { NHA_CUNG_CAP_SMS, type NhaCungCapSms, taoNhaCungCapSms } from './sms.js';

@Injectable()
export class NhacLichService {
  constructor(
    @Inject(KYSELY) private readonly db: Db,
    @Inject(NHA_CUNG_CAP_SMS) private readonly sms: NhaCungCapSms | null,
  ) {}

  /** UC05 — danh sách lịch hẹn cần gọi nhắc của một ngày (mặc định ngày mai) */
  async danhSach(ngay: string): Promise<NhacLichDong[]> {
    const [lich, goi, tin] = await Promise.all([
      truyVanLichHen(this.db)
        .where('lh.ngay', '=', ngay)
        .where('lh.trang_thai', 'in', ['da_dat', 'da_xac_nhan', 'da_huy'])
        .orderBy('lh.gio_bat_dau')
        .orderBy('g.ten')
        .execute(),
      this.db
        .selectFrom('nhac_lich as nl')
        .innerJoin('lich_hen as lh', 'lh.id', 'nl.lich_hen_id')
        .innerJoin('nhan_vien as nv', 'nv.id', 'nl.nhan_vien_id')
        .select(['nl.lich_hen_id', 'nl.ket_qua', 'nl.nhac_luc', 'nl.ghi_chu', 'nv.ho_ten'])
        .where('lh.ngay', '=', ngay)
        .orderBy('nl.nhac_luc')
        .orderBy('nl.id')
        .execute(),
      this.db
        .selectFrom('tin_nhan_sms as t')
        .innerJoin('lich_hen as lh', 'lh.id', 't.lich_hen_id')
        .select(['t.id', 't.lich_hen_id', 't.trang_thai'])
        .where('lh.ngay', '=', ngay)
        .orderBy('t.id')
        .execute(),
    ]);
    // Lịch đã hủy chỉ hiện khi hủy sau cuộc gọi nhắc (khách "xin hủy") để lễ tân thấy kết quả
    const daGoi = new Set(goi.map((g) => g.lich_hen_id));
    return lich
      .filter((lh) => lh.trang_thai !== 'da_huy' || daGoi.has(lh.id))
      .map((lh) => {
        const cuaLich = goi.filter((g) => g.lich_hen_id === lh.id);
        const cuoi = cuaLich.at(-1);
        const sms = tin.filter((t) => t.lich_hen_id === lh.id).at(-1);
        return {
          lich_hen: lh,
          so_lan_goi: cuaLich.length,
          ket_qua_cuoi: cuoi?.ket_qua ?? null,
          nhac_luc_cuoi: cuoi?.nhac_luc ?? null,
          nguoi_goi_cuoi: cuoi?.ho_ten ?? null,
          ghi_chu_cuoi: cuoi?.ghi_chu ?? null,
          sms: sms ? { id: sms.id, trang_thai: sms.trang_thai } : null,
        };
      });
  }

  /** Ghi kết quả gọi — luật nằm trong fn_ghi_nhac_lich (06_giai_doan_2.sql) */
  async ghi(input: NhacLichInput, nd: NguoiDungPhien): Promise<NhacLichDong> {
    await sql`select fn_ghi_nhac_lich(${input.lich_hen_id}, ${nd.id}, ${input.ket_qua}::ket_qua_nhac_lich, ${input.ghi_chu ?? null})`.execute(
      this.db,
    );
    const lh = await this.db.selectFrom('lich_hen').select('ngay').where('id', '=', input.lich_hen_id).executeTakeFirstOrThrow();
    const ds = await this.danhSach(lh.ngay);
    const dong = ds.find((d) => d.lich_hen.id === input.lich_hen_id);
    if (!dong) throw new NotFoundException('Không tìm thấy lịch hẹn');
    return dong;
  }

  // -------------------------------------------------------------------
  // UC06 — tin nhắn
  // -------------------------------------------------------------------
  nhaCungCap(): TrangThaiNhaCungCapSms {
    return { nha_cung_cap: this.sms?.ten ?? null };
  }

  private truyVanTin() {
    return this.db
      .selectFrom('tin_nhan_sms as t')
      .innerJoin('lich_hen as lh', 'lh.id', 't.lich_hen_id')
      .innerJoin('benh_nhan as bn', 'bn.id', 'lh.benh_nhan_id')
      .select([
        't.id',
        't.lich_hen_id',
        'lh.ngay',
        'lh.gio_bat_dau',
        'lh.benh_nhan_id',
        'bn.ho_ten as benh_nhan_ten',
        't.so_dien_thoai',
        't.noi_dung',
        't.trang_thai',
        't.loi',
        't.tao_luc',
        't.gui_luc',
      ])
      .$castTo<TinNhanSms>();
  }

  /** Tin chờ nhắn + tin không gửi được của lịch chưa diễn ra */
  dsCanNhan(): Promise<TinNhanSms[]> {
    return this.truyVanTin()
      .where('t.trang_thai', 'in', ['cho_gui', 'that_bai'])
      .where('lh.ngay', '>=', sql<string>`current_date`)
      .where('lh.trang_thai', 'in', ['da_dat', 'da_xac_nhan'])
      .orderBy('lh.ngay')
      .orderBy('lh.gio_bat_dau')
      .execute();
  }

  private async layTin(tinId: number): Promise<TinNhanSms> {
    const t = await this.truyVanTin().where('t.id', '=', tinId).executeTakeFirst();
    if (!t) throw new NotFoundException('Không tìm thấy tin nhắn');
    return t;
  }

  private async capNhat(
    tinId: number,
    tu: TinNhanSms['trang_thai'][],
    thayDoi: { trang_thai: TinNhanSms['trang_thai']; loi?: string | null; ma?: string },
  ): Promise<TinNhanSms> {
    const { numUpdatedRows } = await this.db
      .updateTable('tin_nhan_sms')
      .set({
        trang_thai: thayDoi.trang_thai,
        loi: thayDoi.loi ?? null,
        ...(thayDoi.ma ? { ma_tham_chieu_nha_cc: thayDoi.ma } : {}),
        ...(thayDoi.trang_thai === 'that_bai' ? {} : { gui_luc: sql`now()` }),
      })
      .where('id', '=', tinId)
      .where('trang_thai', 'in', tu)
      .executeTakeFirst();
    if (!numUpdatedRows) {
      await this.layTin(tinId);
      throw new ConflictException('Tin nhắn đã được xử lý');
    }
    return this.layTin(tinId);
  }

  /** Lễ tân đã tự nhắn bằng điện thoại phòng khám (GĐ-17) */
  daNhanTay(tinId: number): Promise<TinNhanSms> {
    return this.capNhat(tinId, ['cho_gui', 'that_bai'], { trang_thai: 'nhan_tay' });
  }

  thatBai(tinId: number, loi: string): Promise<TinNhanSms> {
    return this.capNhat(tinId, ['cho_gui', 'that_bai'], { trang_thai: 'that_bai', loi });
  }

  /** Gửi qua nhà cung cấp (khi đã tích hợp) */
  async gui(tinId: number): Promise<TinNhanSms> {
    if (!this.sms) {
      throw new ServiceUnavailableException('Chưa tích hợp nhà cung cấp SMS — hãy nhắn tay rồi bấm "Đã nhắn"');
    }
    const t = await this.layTin(tinId);
    if (t.trang_thai !== 'cho_gui' && t.trang_thai !== 'that_bai') throw new ConflictException('Tin nhắn đã được xử lý');
    try {
      const kq = await this.sms.gui(t.so_dien_thoai, t.noi_dung);
      return await this.capNhat(tinId, ['cho_gui', 'that_bai'], { trang_thai: 'da_gui', ma: kq.ma_tham_chieu });
    } catch (e) {
      if (e instanceof ConflictException) throw e;
      return this.capNhat(tinId, ['cho_gui', 'that_bai'], {
        trang_thai: 'that_bai',
        loi: e instanceof Error ? e.message.slice(0, 300) : 'Lỗi nhà cung cấp SMS',
      });
    }
  }
}

@ChoPhep('le_tan')
@Controller()
export class NhacLichController {
  constructor(private readonly service: NhacLichService) {}

  @Get('nhac-lich')
  danhSach(@Query({ schema: ngaySchema }) q: { ngay: string }): Promise<NhacLichDong[]> {
    return this.service.danhSach(q.ngay);
  }

  @Post('nhac-lich')
  ghi(@Body({ schema: nhacLichSchema }) body: NhacLichInput, @NguoiDungHienTai() nd: NguoiDungPhien): Promise<NhacLichDong> {
    return this.service.ghi(body, nd);
  }

  @Get('sms/nha-cung-cap')
  nhaCungCap(): TrangThaiNhaCungCapSms {
    return this.service.nhaCungCap();
  }

  @Get('sms')
  dsCanNhan(): Promise<TinNhanSms[]> {
    return this.service.dsCanNhan();
  }

  @Post('sms/:id/da-nhan-tay')
  @HttpCode(200)
  daNhanTay(@Param('id', { schema: id }) tinId: number): Promise<TinNhanSms> {
    return this.service.daNhanTay(tinId);
  }

  @Post('sms/:id/that-bai')
  @HttpCode(200)
  thatBai(@Param('id', { schema: id }) tinId: number, @Body({ schema: smsThatBaiSchema }) body: { loi: string }) {
    return this.service.thatBai(tinId, body.loi);
  }

  @Post('sms/:id/gui')
  @HttpCode(200)
  gui(@Param('id', { schema: id }) tinId: number): Promise<TinNhanSms> {
    return this.service.gui(tinId);
  }
}

@Module({
  controllers: [NhacLichController],
  providers: [NhacLichService, { provide: NHA_CUNG_CAP_SMS, useFactory: taoNhaCungCapSms }],
})
export class NhacLichModule {}
