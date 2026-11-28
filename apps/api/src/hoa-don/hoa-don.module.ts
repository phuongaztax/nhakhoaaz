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
  UnprocessableEntityException,
} from '@nestjs/common';
import {
  giamGiaSchema,
  type GiamGiaInput,
  type HoaDonChiTiet,
  hoaDonTaoSchema,
  type HoaDonTomTat,
  id,
  type PhieuChoLapHoaDon,
  thanhToanSchema,
  type ThanhToanInput,
} from '@nhakhoa/shared';
import { sql } from 'kysely';
import { z } from 'zod';
import { ChoPhep, NguoiDungHienTai, type NguoiDungPhien } from '../common/xac-thuc.js';
import { type Db, KYSELY } from '../database/database.module.js';
import { truyVanHoaDonTomTat } from './truy-van.js';

const danhSachSchema = z.object({
  q: z.string().trim().max(100).optional(),
  con_no: z.enum(['1', '0']).optional(),
});
const huySchema = z.object({ ly_do: z.string().trim().min(1, 'Nhập lý do hủy').max(300) });

@Injectable()
export class HoaDonService {
  constructor(@Inject(KYSELY) private readonly db: Db) {}

  /** Phiếu đã chốt, có việc tính tiền (ngoài liệu trình) hoặc thuốc có giá, chưa có hóa đơn */
  async choLap(): Promise<PhieuChoLapHoaDon[]> {
    const { rows } = await sql<PhieuChoLapHoaDon>`
      select p.id as phieu_id, p.thoi_gian_kham, p.benh_nhan_id, bn.ho_ten as benh_nhan_ten, bn.ma_benh_nhan,
             bs.ho_ten as bac_si_ten,
             (select count(*)::int from chi_tiet_dieu_tri c where c.phieu_id = p.id and c.lieu_trinh_id is null) as so_dong,
             (select count(*)::int from don_thuoc d join mat_hang m on m.id = d.mat_hang_id
               where d.phieu_id = p.id and m.gia_ban is not null) as so_thuoc
        from phieu_dieu_tri p
        join benh_nhan bn on bn.id = p.benh_nhan_id
        join nhan_vien bs on bs.id = p.bac_si_chinh_id
       where p.hoan_tat_luc is not null
         and not exists (select 1 from hoa_don h where h.phieu_dieu_tri_id = p.id and h.trang_thai = 'hieu_luc')
         and (exists (select 1 from chi_tiet_dieu_tri c where c.phieu_id = p.id and c.lieu_trinh_id is null)
              or exists (select 1 from don_thuoc d join mat_hang m on m.id = d.mat_hang_id
                          where d.phieu_id = p.id and m.gia_ban is not null))
       order by p.thoi_gian_kham desc
       limit 100`.execute(this.db);
    return rows;
  }

  async danhSach(q?: string, conNo?: boolean): Promise<HoaDonTomTat[]> {
    let qb = truyVanHoaDonTomTat(this.db);
    if (conNo) qb = qb.where('h.con_no', '>', 0).where('h.trang_thai', '=', 'hieu_luc');
    if (q) {
      const so = q.replace(/[\s.-]/g, '');
      qb = qb.where((eb) =>
        eb.or([
          eb('h.ma_hoa_don', '=', q.toUpperCase()),
          eb('bn.ma_benh_nhan', '=', q.toUpperCase()),
          eb('bn.so_dien_thoai', 'like', `${so}%`),
          eb(sql`f_khong_dau(bn.ho_ten)`, 'like', sql`'%' || f_khong_dau(${q}) || '%'`),
        ]),
      );
    }
    return qb.orderBy('h.ngay_lap', 'desc').limit(100).execute();
  }

  async chiTiet(hoaDonId: number): Promise<HoaDonChiTiet> {
    const h = await this.db
      .selectFrom('v_hoa_don_tong_hop as h')
      .innerJoin('hoa_don as hd', 'hd.id', 'h.id')
      .innerJoin('benh_nhan as bn', 'bn.id', 'h.benh_nhan_id')
      .innerJoin('nhan_vien as nl', 'nl.id', 'hd.nguoi_lap_id')
      .leftJoin('nhan_vien as nd', 'nd.id', 'hd.nguoi_duyet_giam_id')
      .select([
        'h.id',
        'h.ma_hoa_don',
        'h.ngay_lap',
        'h.benh_nhan_id',
        'bn.ho_ten as benh_nhan_ten',
        'bn.ma_benh_nhan',
        'bn.so_dien_thoai',
        sql<'phieu' | 'lieu_trinh'>`case when h.lieu_trinh_id is not null then 'lieu_trinh' else 'phieu' end`.as('loai'),
        'h.trang_thai',
        'h.tong_tien',
        'h.da_thu',
        'h.con_no',
        'h.phieu_dieu_tri_id',
        'h.lieu_trinh_id',
        'nl.ho_ten as nguoi_lap_ten',
        'hd.kieu_giam',
        'hd.ly_do_giam',
        'nd.ho_ten as nguoi_duyet_giam_ten',
        'h.tong_truoc_giam',
        'h.tong_giam',
      ])
      .where('h.id', '=', hoaDonId)
      .executeTakeFirst();
    if (!h) throw new NotFoundException('Không tìm thấy hóa đơn');

    const [dong, thanh_toan] = await Promise.all([
      this.db
        .selectFrom('chi_tiet_hoa_don as c')
        .leftJoin('nhan_vien as nv', 'nv.id', 'c.bac_si_id')
        .select(['c.id', 'c.loai', 'c.mo_ta', 'nv.ho_ten as bac_si_ten', 'c.so_luong', 'c.don_gia', 'c.giam_gia', 'c.thanh_tien'])
        .where('c.hoa_don_id', '=', hoaDonId)
        .orderBy('c.id')
        .execute(),
      this.db
        .selectFrom('thanh_toan as t')
        .innerJoin('nhan_vien as nv', 'nv.id', 't.nguoi_thu_id')
        .select(['t.id', 't.so_tien', 't.hinh_thuc', 't.thu_luc', 'nv.ho_ten as nguoi_thu_ten', 't.ma_giao_dich_nh', 't.ghi_chu'])
        .where('t.hoa_don_id', '=', hoaDonId)
        .orderBy('t.thu_luc')
        .execute(),
    ]);
    return { ...h, dong, thanh_toan } as HoaDonChiTiet;
  }

  /** UC19 — Lập hóa đơn từ phiếu đã chốt; giá lấy theo ngày khám và chép vào dòng (QĐ-04) */
  async tao(phieuId: number, nd: NguoiDungPhien): Promise<HoaDonChiTiet> {
    const p = await this.db
      .selectFrom('phieu_dieu_tri')
      .select(['id', 'hoan_tat_luc'])
      .where('id', '=', phieuId)
      .executeTakeFirst();
    if (!p) throw new NotFoundException('Không tìm thấy phiếu điều trị');
    if (!p.hoan_tat_luc) throw new UnprocessableEntityException('Bác sĩ chưa hoàn tất phiếu điều trị');
    const { rows } = await sql<{ id: number }>`select fn_lap_hoa_don(${phieuId}::bigint, ${nd.id}::bigint) as id`.execute(
      this.db,
    );
    return this.chiTiet(rows[0].id);
  }

  /** UC21 — Giảm ở tổng (số tiền hoặc %) → hàm DB phân bổ xuống từng dòng (QĐ-03) */
  async giamGia(hoaDonId: number, input: GiamGiaInput, nd: NguoiDungPhien): Promise<HoaDonChiTiet> {
    const h = await this.chiTiet(hoaDonId);
    if (h.trang_thai !== 'hieu_luc') throw new ConflictException('Hóa đơn đã hủy');
    let soTien: number;
    if (input.kieu === 'phan_tram') {
      if (input.gia_tri > 100) throw new UnprocessableEntityException('Phần trăm giảm tối đa 100');
      soTien = Math.round((h.tong_truoc_giam * input.gia_tri) / 100 / 1000) * 1000;
    } else {
      soTien = Math.round(input.gia_tri);
    }
    if (soTien > h.tong_truoc_giam) throw new UnprocessableEntityException('Số tiền giảm lớn hơn tổng hóa đơn');
    await sql`select fn_giam_gia_tong(${hoaDonId}::bigint, ${soTien}::numeric, ${input.ly_do}, ${nd.id}::bigint)`.execute(
      this.db,
    );
    return this.chiTiet(hoaDonId);
  }

  /** UC22 — Thu tiền; trigger chặn thu vượt số còn nợ */
  async thanhToan(hoaDonId: number, input: ThanhToanInput, nd: NguoiDungPhien): Promise<HoaDonChiTiet> {
    await this.db
      .insertInto('thanh_toan')
      .values({
        hoa_don_id: hoaDonId,
        so_tien: input.so_tien,
        hinh_thuc: input.hinh_thuc,
        nguoi_thu_id: nd.id,
        ma_giao_dich_nh: input.ma_giao_dich_nh ?? null,
        ghi_chu: input.ghi_chu ?? null,
      })
      .execute();
    return this.chiTiet(hoaDonId);
  }

  /** Hủy hóa đơn lập sai — chỉ khi chưa thu tiền (QĐ-11, trigger kiểm tra) */
  async huy(hoaDonId: number, lyDo: string): Promise<HoaDonChiTiet> {
    const r = await this.db
      .updateTable('hoa_don')
      .set({ trang_thai: 'da_huy', ly_do_huy: lyDo })
      .where('id', '=', hoaDonId)
      .where('trang_thai', '=', 'hieu_luc')
      .executeTakeFirst();
    if (!r.numUpdatedRows) throw new ConflictException('Hóa đơn không tồn tại hoặc đã hủy');
    return this.chiTiet(hoaDonId);
  }
}

@ChoPhep('le_tan')
@Controller('hoa-don')
export class HoaDonController {
  constructor(private readonly service: HoaDonService) {}

  @Get('cho-lap')
  choLap(): Promise<PhieuChoLapHoaDon[]> {
    return this.service.choLap();
  }

  /** UC23 — danh sách / công nợ (?con_no=1) */
  @Get()
  danhSach(@Query({ schema: danhSachSchema }) q: z.infer<typeof danhSachSchema>): Promise<HoaDonTomTat[]> {
    return this.service.danhSach(q.q, q.con_no === '1');
  }

  @Get(':id')
  chiTiet(@Param('id', { schema: id }) hoaDonId: number): Promise<HoaDonChiTiet> {
    return this.service.chiTiet(hoaDonId);
  }

  @Post()
  tao(
    @Body({ schema: hoaDonTaoSchema }) body: { phieu_dieu_tri_id: number },
    @NguoiDungHienTai() nd: NguoiDungPhien,
  ): Promise<HoaDonChiTiet> {
    return this.service.tao(body.phieu_dieu_tri_id, nd);
  }

  @Post(':id/giam-gia')
  @HttpCode(200)
  giamGia(
    @Param('id', { schema: id }) hoaDonId: number,
    @Body({ schema: giamGiaSchema }) body: GiamGiaInput,
    @NguoiDungHienTai() nd: NguoiDungPhien,
  ): Promise<HoaDonChiTiet> {
    return this.service.giamGia(hoaDonId, body, nd);
  }

  @Post(':id/thanh-toan')
  @HttpCode(200)
  thanhToan(
    @Param('id', { schema: id }) hoaDonId: number,
    @Body({ schema: thanhToanSchema }) body: ThanhToanInput,
    @NguoiDungHienTai() nd: NguoiDungPhien,
  ): Promise<HoaDonChiTiet> {
    return this.service.thanhToan(hoaDonId, body, nd);
  }

  @Post(':id/huy')
  @HttpCode(200)
  huy(
    @Param('id', { schema: id }) hoaDonId: number,
    @Body({ schema: huySchema }) body: z.infer<typeof huySchema>,
  ): Promise<HoaDonChiTiet> {
    return this.service.huy(hoaDonId, body.ly_do);
  }
}

@Module({ controllers: [HoaDonController], providers: [HoaDonService] })
export class HoaDonModule {}
