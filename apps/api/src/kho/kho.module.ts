import {
  Body,
  Controller,
  Get,
  HttpCode,
  Inject,
  Injectable,
  Module,
  NotFoundException,
  Param,
  Patch,
  Post,
} from '@nestjs/common';
import {
  type CanhBaoTonKho,
  type GiaoDichKho,
  huyHongSchema,
  type HuyHongInput,
  id,
  kiemKeSchema,
  type KiemKeInput,
  type MatHangInput,
  matHangSchema,
  type MatHangTon,
  nhapKhoSchema,
  type NhapKhoInput,
} from '@nhakhoa/shared';
import { sql } from 'kysely';
import { ChoPhep, NguoiDungHienTai, type NguoiDungPhien } from '../common/xac-thuc.js';
import { type Db, KYSELY } from '../database/database.module.js';

@Injectable()
export class KhoService {
  constructor(@Inject(KYSELY) private readonly db: Db) {}

  private truyVanTon() {
    return this.db
      .selectFrom('mat_hang as m')
      .innerJoin('v_ton_kho as v', 'v.mat_hang_id', 'm.id')
      .select([
        'm.id',
        'm.ma',
        'm.ten',
        'm.loai',
        'm.don_vi_tinh',
        'm.nguong_canh_bao',
        'm.gia_ban',
        'm.dang_su_dung',
        sql<number>`v.ton_kho`.as('ton_kho'),
        sql<boolean>`v.duoi_nguong and m.nguong_canh_bao > 0`.as('duoi_nguong'),
      ])
      .$castTo<MatHangTon>();
  }

  /** UC27 — tồn kho mọi mặt hàng; dưới ngưỡng lên đầu */
  tonKho(): Promise<MatHangTon[]> {
    return this.truyVanTon()
      .orderBy('m.dang_su_dung', 'desc')
      .orderBy(sql`v.duoi_nguong and m.nguong_canh_bao > 0`, 'desc')
      .orderBy('m.loai')
      .orderBy('m.ten')
      .execute();
  }

  private async layMot(matHangId: number): Promise<MatHangTon> {
    const m = await this.truyVanTon().where('m.id', '=', matHangId).executeTakeFirst();
    if (!m) throw new NotFoundException('Không tìm thấy mặt hàng');
    return m;
  }

  /** Sổ kho của một mặt hàng, mới nhất trước, kèm tồn sau mỗi bút toán */
  async soKho(matHangId: number): Promise<GiaoDichKho[]> {
    await this.layMot(matHangId);
    const { rows } = await sql<GiaoDichKho>`
      select * from (
        select g.id, g.loai, g.so_luong, g.don_gia, g.nha_cung_cap, g.ghi_chu, g.created_at,
               sum(g.so_luong) over (order by g.created_at, g.id) as ton_sau,
               nv.ho_ten as nhan_vien_ten,
               coalesce(p1.id, p2.id) as phieu_id,
               coalesce(b1.ho_ten, b2.ho_ten) as benh_nhan_ten
          from giao_dich_kho g
          left join nhan_vien nv on nv.id = g.nhan_vien_id
          left join don_thuoc d on d.id = g.don_thuoc_id
          left join phieu_dieu_tri p1 on p1.id = d.phieu_id
          left join benh_nhan b1 on b1.id = p1.benh_nhan_id
          left join vat_tu_su_dung v on v.id = g.vat_tu_su_dung_id
          left join phieu_dieu_tri p2 on p2.id = v.phieu_id
          left join benh_nhan b2 on b2.id = p2.benh_nhan_id
         where g.mat_hang_id = ${matHangId}
      ) t
      order by created_at desc, id desc
      limit 200`.execute(this.db);
    return rows;
  }

  async taoMatHang(input: MatHangInput): Promise<MatHangTon> {
    const { id: moi } = await this.db
      .insertInto('mat_hang')
      .values({
        ma: input.ma,
        ten: input.ten,
        loai: input.loai,
        don_vi_tinh: input.don_vi_tinh,
        nguong_canh_bao: input.nguong_canh_bao,
        gia_ban: input.loai === 'thuoc' ? (input.gia_ban ?? null) : null,
        dang_su_dung: input.dang_su_dung,
      })
      .returning('id')
      .executeTakeFirstOrThrow();
    return this.layMot(moi);
  }

  /** Đổi giá bán thuốc chỉ ảnh hưởng hóa đơn lập sau (hóa đơn cũ đã chép giá — QĐ-04) */
  async suaMatHang(matHangId: number, input: MatHangInput): Promise<MatHangTon> {
    await this.layMot(matHangId);
    await this.db
      .updateTable('mat_hang')
      .set({
        ma: input.ma,
        ten: input.ten,
        loai: input.loai,
        don_vi_tinh: input.don_vi_tinh,
        nguong_canh_bao: input.nguong_canh_bao,
        gia_ban: input.loai === 'thuoc' ? (input.gia_ban ?? null) : null,
        dang_su_dung: input.dang_su_dung,
      })
      .where('id', '=', matHangId)
      .execute();
    return this.layMot(matHangId);
  }

  /** Nhập kho — trigger tự đóng cảnh báo khi tồn vượt ngưỡng */
  async nhap(input: NhapKhoInput, nd: NguoiDungPhien): Promise<MatHangTon> {
    await this.layMot(input.mat_hang_id);
    await this.db
      .insertInto('giao_dich_kho')
      .values({
        mat_hang_id: input.mat_hang_id,
        loai: 'nhap',
        so_luong: input.so_luong,
        don_gia: input.don_gia ?? null,
        nha_cung_cap: input.nha_cung_cap ?? null,
        ghi_chu: input.ghi_chu ?? null,
        nhan_vien_id: nd.id,
      })
      .execute();
    return this.layMot(input.mat_hang_id);
  }

  /** Hủy hỏng / hết hạn — trigger chặn vượt tồn (G5) */
  async huyHong(input: HuyHongInput, nd: NguoiDungPhien): Promise<MatHangTon> {
    await this.layMot(input.mat_hang_id);
    await this.db
      .insertInto('giao_dich_kho')
      .values({
        mat_hang_id: input.mat_hang_id,
        loai: 'huy_hong',
        so_luong: -input.so_luong,
        ghi_chu: input.ghi_chu,
        nhan_vien_id: nd.id,
      })
      .execute();
    return this.layMot(input.mat_hang_id);
  }

  /** Kiểm kê: nhập số đếm thực tế, hàm fn_kiem_ke ghi bút toán chênh lệch */
  async kiemKe(input: KiemKeInput, nd: NguoiDungPhien): Promise<MatHangTon & { chenh_lech: number }> {
    const { rows } = await sql<{ lech: number }>`select fn_kiem_ke(${input.mat_hang_id}, ${input.so_dem}, ${nd.id}, ${input.ghi_chu ?? null}) as lech`.execute(
      this.db,
    );
    return { ...(await this.layMot(input.mat_hang_id)), chenh_lech: Number(rows[0].lech) };
  }

  /** UC28 — cảnh báo đang mở (GĐ-13), tồn kho tính lại tại lúc xem */
  canhBao(): Promise<CanhBaoTonKho[]> {
    return this.db
      .selectFrom('canh_bao_ton_kho as cb')
      .innerJoin('mat_hang as m', 'm.id', 'cb.mat_hang_id')
      .innerJoin('v_ton_kho as v', 'v.mat_hang_id', 'm.id')
      .select([
        'cb.id',
        'cb.mat_hang_id',
        'm.ma',
        'm.ten',
        'm.loai',
        'm.don_vi_tinh',
        sql<number>`v.ton_kho`.as('ton_kho'),
        sql<number>`m.nguong_canh_bao`.as('nguong'),
        'cb.tao_luc',
      ])
      .where('cb.da_xu_ly', '=', false)
      .orderBy(sql`v.ton_kho - m.nguong_canh_bao`)
      .$castTo<CanhBaoTonKho>()
      .execute();
  }

  /** Đánh dấu đã xử lý (vd đã đặt hàng). Lần xuất kho sau mà vẫn dưới ngưỡng sẽ báo lại. */
  async xuLyCanhBao(canhBaoId: number, nd: NguoiDungPhien): Promise<void> {
    const { numUpdatedRows } = await this.db
      .updateTable('canh_bao_ton_kho')
      .set({ da_xu_ly: true, xu_ly_boi: nd.id, xu_ly_luc: sql`now()` })
      .where('id', '=', canhBaoId)
      .where('da_xu_ly', '=', false)
      .executeTakeFirst();
    if (!numUpdatedRows) throw new NotFoundException('Cảnh báo không tồn tại hoặc đã xử lý');
  }
}

@ChoPhep('quan_ly')
@Controller()
export class KhoController {
  constructor(private readonly service: KhoService) {}

  @Get('kho')
  tonKho(): Promise<MatHangTon[]> {
    return this.service.tonKho();
  }

  @Get('kho/canh-bao')
  canhBao(): Promise<CanhBaoTonKho[]> {
    return this.service.canhBao();
  }

  @Post('kho/canh-bao/:id/xu-ly')
  @HttpCode(204)
  xuLyCanhBao(@Param('id', { schema: id }) canhBaoId: number, @NguoiDungHienTai() nd: NguoiDungPhien): Promise<void> {
    return this.service.xuLyCanhBao(canhBaoId, nd);
  }

  @Post('kho/nhap')
  nhap(@Body({ schema: nhapKhoSchema }) body: NhapKhoInput, @NguoiDungHienTai() nd: NguoiDungPhien): Promise<MatHangTon> {
    return this.service.nhap(body, nd);
  }

  @Post('kho/huy-hong')
  huyHong(@Body({ schema: huyHongSchema }) body: HuyHongInput, @NguoiDungHienTai() nd: NguoiDungPhien): Promise<MatHangTon> {
    return this.service.huyHong(body, nd);
  }

  @Post('kho/kiem-ke')
  kiemKe(@Body({ schema: kiemKeSchema }) body: KiemKeInput, @NguoiDungHienTai() nd: NguoiDungPhien) {
    return this.service.kiemKe(body, nd);
  }

  @Get('kho/:id/so-kho')
  soKho(@Param('id', { schema: id }) matHangId: number): Promise<GiaoDichKho[]> {
    return this.service.soKho(matHangId);
  }

  @Post('mat-hang')
  taoMatHang(@Body({ schema: matHangSchema }) body: MatHangInput): Promise<MatHangTon> {
    return this.service.taoMatHang(body);
  }

  @Patch('mat-hang/:id')
  suaMatHang(@Param('id', { schema: id }) matHangId: number, @Body({ schema: matHangSchema }) body: MatHangInput) {
    return this.service.suaMatHang(matHangId, body);
  }
}

@Module({ controllers: [KhoController], providers: [KhoService] })
export class KhoModule {}
