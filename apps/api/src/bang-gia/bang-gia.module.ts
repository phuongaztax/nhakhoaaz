import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Inject,
  Injectable,
  Module,
  NotFoundException,
  Param,
  Patch,
  Post,
  Put,
  UnprocessableEntityException,
} from '@nestjs/common';
import {
  datGiaSchema,
  type DatGiaInput,
  type DichVuBangGia,
  type DichVuInput,
  dichVuSchema,
  type DinhMucInput,
  dinhMucSchema,
  id,
} from '@nhakhoa/shared';
import { sql } from 'kysely';
import { homNayVN } from '../common/thoi-gian.js';
import { ChoPhep, NguoiDungHienTai, type NguoiDungPhien } from '../common/xac-thuc.js';
import { type Db, KYSELY } from '../database/database.module.js';

@Injectable()
export class BangGiaService {
  constructor(@Inject(KYSELY) private readonly db: Db) {}

  /** UC26 — danh mục dịch vụ kèm giá đang áp dụng, giá hẹn sắp tới, lịch sử giá, định mức vật tư */
  async danhSach(dichVuId?: number): Promise<DichVuBangGia[]> {
    let qb = this.db
      .selectFrom('danh_muc_dich_vu as dv')
      .select([
        'dv.id',
        'dv.ma',
        'dv.ten',
        'dv.nhom',
        'dv.theo_rang',
        'dv.la_goi_lieu_trinh',
        'dv.so_buoi_mac_dinh',
        'dv.so_khung_du_kien',
        'dv.dang_su_dung',
        sql<number | null>`fn_gia_dich_vu(dv.id, current_date)`.as('gia_hien_tai'),
        sql<DichVuBangGia['gia_tiep_theo']>`(
          select json_build_object('id', g.id, 'don_gia', g.don_gia, 'hieu_luc_tu', g.hieu_luc_tu)
            from bang_gia g where g.dich_vu_id = dv.id and g.hieu_luc_tu > current_date
           order by g.hieu_luc_tu limit 1)`.as('gia_tiep_theo'),
        sql<DichVuBangGia['lich_su_gia']>`coalesce((
          select json_agg(json_build_object('id', g.id, 'don_gia', g.don_gia, 'hieu_luc_tu', g.hieu_luc_tu,
                                            'hieu_luc_den', g.hieu_luc_den, 'ghi_chu', g.ghi_chu,
                                            'nguoi_dat', nv.ho_ten) order by g.hieu_luc_tu desc)
            from bang_gia g left join nhan_vien nv on nv.id = g.created_by
           where g.dich_vu_id = dv.id), '[]')`.as('lich_su_gia'),
        sql<DichVuBangGia['dinh_muc']>`coalesce((
          select json_agg(json_build_object('mat_hang_id', m.id, 'ten', m.ten, 'don_vi_tinh', m.don_vi_tinh,
                                            'so_luong', dm.so_luong::float8) order by m.ten)
            from dinh_muc_vat_tu dm join mat_hang m on m.id = dm.mat_hang_id
           where dm.dich_vu_id = dv.id), '[]')`.as('dinh_muc'),
      ])
      .orderBy('dv.dang_su_dung', 'desc')
      .orderBy('dv.la_goi_lieu_trinh')
      .orderBy('dv.nhom')
      .orderBy('dv.ten');
    if (dichVuId !== undefined) qb = qb.where('dv.id', '=', dichVuId);
    return qb.$castTo<DichVuBangGia>().execute();
  }

  private async layMot(dichVuId: number): Promise<DichVuBangGia> {
    const [dv] = await this.danhSach(dichVuId);
    if (!dv) throw new NotFoundException('Không tìm thấy dịch vụ');
    return dv;
  }

  async taoDichVu(input: DichVuInput, nd: NguoiDungPhien): Promise<DichVuBangGia> {
    const moi = await this.db.transaction().execute(async (trx) => {
      const { id: dvId } = await trx
        .insertInto('danh_muc_dich_vu')
        .values({
          ma: input.ma,
          ten: input.ten,
          nhom: input.nhom ?? null,
          theo_rang: input.theo_rang,
          la_goi_lieu_trinh: input.la_goi_lieu_trinh,
          so_buoi_mac_dinh: input.la_goi_lieu_trinh ? (input.so_buoi_mac_dinh ?? null) : null,
          so_khung_du_kien: input.so_khung_du_kien,
          dang_su_dung: input.dang_su_dung,
        })
        .returning('id')
        .executeTakeFirstOrThrow();
      if (input.don_gia !== undefined) {
        await sql`select fn_dat_gia(${dvId}, ${input.don_gia}, ${homNayVN()}::date, ${nd.id}, 'Giá ban đầu')`.execute(trx);
      }
      return dvId;
    });
    return this.layMot(moi);
  }

  /** Sửa thông tin dịch vụ. Giá không sửa ở đây — đặt giá mới bằng datGia (QĐ-13). */
  async suaDichVu(dichVuId: number, input: DichVuInput): Promise<DichVuBangGia> {
    await this.layMot(dichVuId);
    await this.db
      .updateTable('danh_muc_dich_vu')
      .set({
        ma: input.ma,
        ten: input.ten,
        nhom: input.nhom ?? null,
        theo_rang: input.theo_rang,
        la_goi_lieu_trinh: input.la_goi_lieu_trinh,
        so_buoi_mac_dinh: input.la_goi_lieu_trinh ? (input.so_buoi_mac_dinh ?? null) : null,
        so_khung_du_kien: input.so_khung_du_kien,
        dang_su_dung: input.dang_su_dung,
      })
      .where('id', '=', dichVuId)
      .execute();
    return this.layMot(dichVuId);
  }

  /** Luật đặt giá nằm trong fn_dat_gia (06_giai_doan_2.sql, G2) */
  async datGia(input: DatGiaInput, nd: NguoiDungPhien): Promise<DichVuBangGia> {
    await sql`select fn_dat_gia(${input.dich_vu_id}, ${input.don_gia}, ${input.hieu_luc_tu}::date, ${nd.id}, ${input.ghi_chu ?? null})`.execute(
      this.db,
    );
    return this.layMot(input.dich_vu_id);
  }

  async xoaGiaHen(bangGiaId: number): Promise<DichVuBangGia> {
    const g = await this.db.selectFrom('bang_gia').select('dich_vu_id').where('id', '=', bangGiaId).executeTakeFirst();
    if (!g) throw new NotFoundException('Không tìm thấy giá');
    await sql`select fn_xoa_gia_hen(${bangGiaId})`.execute(this.db);
    return this.layMot(g.dich_vu_id);
  }

  /** Định mức vật tư tự trừ kho khi làm dịch vụ (GĐ-12) — thay toàn bộ, chỉ ảnh hưởng lần làm sau */
  async datDinhMuc(dichVuId: number, input: DinhMucInput): Promise<DichVuBangGia> {
    await this.layMot(dichVuId);
    await this.db.transaction().execute(async (trx) => {
      if (input.dong.length) {
        const vt = await trx
          .selectFrom('mat_hang')
          .select('id')
          .where(
            'id',
            'in',
            input.dong.map((d) => d.mat_hang_id),
          )
          .where('loai', '=', 'vat_tu')
          .execute();
        if (vt.length !== input.dong.length) throw new UnprocessableEntityException('Định mức chỉ gồm vật tư (không phải thuốc)');
      }
      await trx.deleteFrom('dinh_muc_vat_tu').where('dich_vu_id', '=', dichVuId).execute();
      if (input.dong.length) {
        await trx
          .insertInto('dinh_muc_vat_tu')
          .values(input.dong.map((d) => ({ dich_vu_id: dichVuId, mat_hang_id: d.mat_hang_id, so_luong: d.so_luong })))
          .execute();
      }
    });
    return this.layMot(dichVuId);
  }
}

@Controller()
export class BangGiaController {
  constructor(private readonly service: BangGiaService) {}

  /** Lễ tân, bác sĩ xem được bảng giá (tư vấn khách); chỉ Quản lý sửa */
  @Get('bang-gia')
  danhSach(): Promise<DichVuBangGia[]> {
    return this.service.danhSach();
  }

  @ChoPhep('quan_ly')
  @Post('bang-gia')
  datGia(@Body({ schema: datGiaSchema }) body: DatGiaInput, @NguoiDungHienTai() nd: NguoiDungPhien): Promise<DichVuBangGia> {
    return this.service.datGia(body, nd);
  }

  @ChoPhep('quan_ly')
  @Delete('bang-gia/:id')
  @HttpCode(200)
  xoaGiaHen(@Param('id', { schema: id }) bangGiaId: number): Promise<DichVuBangGia> {
    return this.service.xoaGiaHen(bangGiaId);
  }

  @ChoPhep('quan_ly')
  @Post('dich-vu')
  taoDichVu(@Body({ schema: dichVuSchema }) body: DichVuInput, @NguoiDungHienTai() nd: NguoiDungPhien): Promise<DichVuBangGia> {
    return this.service.taoDichVu(body, nd);
  }

  @ChoPhep('quan_ly')
  @Patch('dich-vu/:id')
  suaDichVu(@Param('id', { schema: id }) dichVuId: number, @Body({ schema: dichVuSchema }) body: DichVuInput) {
    return this.service.suaDichVu(dichVuId, body);
  }

  @ChoPhep('quan_ly')
  @Put('dich-vu/:id/dinh-muc')
  datDinhMuc(@Param('id', { schema: id }) dichVuId: number, @Body({ schema: dinhMucSchema }) body: DinhMucInput) {
    return this.service.datDinhMuc(dichVuId, body);
  }
}

@Module({ controllers: [BangGiaController], providers: [BangGiaService] })
export class BangGiaModule {}
