import {
  Body,
  ConflictException,
  Controller,
  Get,
  Inject,
  Injectable,
  Module,
  NotFoundException,
  Param,
  Patch,
  Post,
  UnprocessableEntityException,
} from '@nestjs/common';
import {
  type Ghe,
  type GheInput,
  gheSchema,
  id,
  type NhanVien,
  type NhanVienInput,
  nhanVienSchema,
  type TaiKhoanSuaInput,
  taiKhoanSuaSchema,
  type TaiKhoanTaoInput,
  taiKhoanTaoSchema,
} from '@nhakhoa/shared';
import { sql } from 'kysely';
import { ChoPhep, NguoiDungHienTai, type NguoiDungPhien } from '../common/xac-thuc.js';
import { type Db, KYSELY } from '../database/database.module.js';

/** bcrypt ngay trong PostgreSQL (pgcrypto), cùng cách hash với dữ liệu sẵn có */
const bamMatKhau = (mk: string) => sql<string>`crypt(${mk}, gen_salt('bf', 10))`;

@Injectable()
export class NhanVienService {
  constructor(@Inject(KYSELY) private readonly db: Db) {}

  private truyVan() {
    return this.db
      .selectFrom('nhan_vien as nv')
      .leftJoin('tai_khoan as tk', 'tk.nhan_vien_id', 'nv.id')
      .select([
        'nv.id',
        'nv.ho_ten',
        'nv.vai_tro',
        'nv.so_dien_thoai',
        'nv.email',
        'nv.chuyen_mon',
        'nv.la_ban_thoi_gian',
        'nv.ngay_vao_lam',
        'nv.dang_lam_viec',
        sql<NhanVien['tai_khoan']>`case when tk.id is null then null else json_build_object(
          'ten_dang_nhap', tk.ten_dang_nhap, 'bi_khoa', tk.bi_khoa, 'lan_dang_nhap_cuoi', tk.lan_dang_nhap_cuoi) end`.as(
          'tai_khoan',
        ),
      ])
      .$castTo<NhanVien>();
  }

  /** UC30 */
  danhSach(): Promise<NhanVien[]> {
    return this.truyVan().orderBy('nv.dang_lam_viec', 'desc').orderBy('nv.vai_tro').orderBy('nv.ho_ten').execute();
  }

  private async layMot(nhanVienId: number): Promise<NhanVien> {
    const nv = await this.truyVan().where('nv.id', '=', nhanVienId).executeTakeFirst();
    if (!nv) throw new NotFoundException('Không tìm thấy nhân viên');
    return nv;
  }

  async tao(input: NhanVienInput): Promise<NhanVien> {
    const { id: moi } = await this.db
      .insertInto('nhan_vien')
      .values({
        ho_ten: input.ho_ten,
        vai_tro: input.vai_tro,
        so_dien_thoai: input.so_dien_thoai ?? null,
        email: input.email ?? null,
        chuyen_mon: input.chuyen_mon ?? null,
        la_ban_thoi_gian: input.la_ban_thoi_gian,
        ngay_vao_lam: input.ngay_vao_lam ?? null,
        dang_lam_viec: input.dang_lam_viec,
      })
      .returning('id')
      .executeTakeFirstOrThrow();
    return this.layMot(moi);
  }

  /** Trigger tg_nhan_vien_giu_lich chặn cho nghỉ bác sĩ còn lịch hẹn (G4) */
  async sua(nhanVienId: number, input: NhanVienInput, nd: NguoiDungPhien): Promise<NhanVien> {
    const cu = await this.layMot(nhanVienId);
    if (nhanVienId === nd.id && (!input.dang_lam_viec || input.vai_tro !== cu.vai_tro)) {
      throw new UnprocessableEntityException('Không tự đổi vai trò hoặc cho chính mình nghỉ việc');
    }
    await this.db
      .updateTable('nhan_vien')
      .set({
        ho_ten: input.ho_ten,
        vai_tro: input.vai_tro,
        so_dien_thoai: input.so_dien_thoai ?? null,
        email: input.email ?? null,
        chuyen_mon: input.chuyen_mon ?? null,
        la_ban_thoi_gian: input.la_ban_thoi_gian,
        ngay_vao_lam: input.ngay_vao_lam ?? null,
        dang_lam_viec: input.dang_lam_viec,
      })
      .where('id', '=', nhanVienId)
      .execute();
    return this.layMot(nhanVienId);
  }

  async taoTaiKhoan(nhanVienId: number, input: TaiKhoanTaoInput): Promise<NhanVien> {
    const nv = await this.layMot(nhanVienId);
    if (nv.tai_khoan) throw new ConflictException('Nhân viên đã có tài khoản');
    await this.db
      .insertInto('tai_khoan')
      .values({ nhan_vien_id: nhanVienId, ten_dang_nhap: input.ten_dang_nhap, mat_khau_hash: bamMatKhau(input.mat_khau) })
      .execute();
    return this.layMot(nhanVienId);
  }

  /** Khóa/mở khóa (có hiệu lực ngay ở request kế tiếp) hoặc đặt lại mật khẩu */
  async suaTaiKhoan(nhanVienId: number, input: TaiKhoanSuaInput, nd: NguoiDungPhien): Promise<NhanVien> {
    const nv = await this.layMot(nhanVienId);
    if (!nv.tai_khoan) throw new NotFoundException('Nhân viên chưa có tài khoản');
    if (nhanVienId === nd.id && input.bi_khoa) throw new UnprocessableEntityException('Không tự khóa tài khoản của mình');
    await this.db
      .updateTable('tai_khoan')
      .set({
        ...(input.bi_khoa !== undefined ? { bi_khoa: input.bi_khoa } : {}),
        ...(input.mat_khau !== undefined ? { mat_khau_hash: bamMatKhau(input.mat_khau) } : {}),
      })
      .where('nhan_vien_id', '=', nhanVienId)
      .execute();
    return this.layMot(nhanVienId);
  }

  // -------------------------------------------------------------------
  // Ghế
  // -------------------------------------------------------------------
  dsGhe(): Promise<Ghe[]> {
    return this.db.selectFrom('ghe').select(['id', 'ten', 'dang_hoat_dong', 'ghi_chu']).orderBy('id').execute();
  }

  async taoGhe(input: GheInput): Promise<Ghe> {
    return this.db
      .insertInto('ghe')
      .values({ ten: input.ten, dang_hoat_dong: input.dang_hoat_dong, ghi_chu: input.ghi_chu ?? null })
      .returning(['id', 'ten', 'dang_hoat_dong', 'ghi_chu'])
      .executeTakeFirstOrThrow();
  }

  /** Trigger tg_ghe_giu_lich chặn ngừng ghế còn lịch hẹn (G4) */
  async suaGhe(gheId: number, input: GheInput): Promise<Ghe> {
    const g = await this.db
      .updateTable('ghe')
      .set({ ten: input.ten, dang_hoat_dong: input.dang_hoat_dong, ghi_chu: input.ghi_chu ?? null })
      .where('id', '=', gheId)
      .returning(['id', 'ten', 'dang_hoat_dong', 'ghi_chu'])
      .executeTakeFirst();
    if (!g) throw new NotFoundException('Không tìm thấy ghế');
    return g;
  }
}

@ChoPhep('quan_ly')
@Controller()
export class NhanVienController {
  constructor(private readonly service: NhanVienService) {}

  @Get('nhan-vien')
  danhSach(): Promise<NhanVien[]> {
    return this.service.danhSach();
  }

  @Post('nhan-vien')
  tao(@Body({ schema: nhanVienSchema }) body: NhanVienInput): Promise<NhanVien> {
    return this.service.tao(body);
  }

  @Patch('nhan-vien/:id')
  sua(
    @Param('id', { schema: id }) nhanVienId: number,
    @Body({ schema: nhanVienSchema }) body: NhanVienInput,
    @NguoiDungHienTai() nd: NguoiDungPhien,
  ): Promise<NhanVien> {
    return this.service.sua(nhanVienId, body, nd);
  }

  @Post('nhan-vien/:id/tai-khoan')
  taoTaiKhoan(@Param('id', { schema: id }) nhanVienId: number, @Body({ schema: taiKhoanTaoSchema }) body: TaiKhoanTaoInput) {
    return this.service.taoTaiKhoan(nhanVienId, body);
  }

  @Patch('nhan-vien/:id/tai-khoan')
  suaTaiKhoan(
    @Param('id', { schema: id }) nhanVienId: number,
    @Body({ schema: taiKhoanSuaSchema }) body: TaiKhoanSuaInput,
    @NguoiDungHienTai() nd: NguoiDungPhien,
  ): Promise<NhanVien> {
    return this.service.suaTaiKhoan(nhanVienId, body, nd);
  }

  @Get('ghe')
  dsGhe(): Promise<Ghe[]> {
    return this.service.dsGhe();
  }

  @Post('ghe')
  taoGhe(@Body({ schema: gheSchema }) body: GheInput): Promise<Ghe> {
    return this.service.taoGhe(body);
  }

  @Patch('ghe/:id')
  suaGhe(@Param('id', { schema: id }) gheId: number, @Body({ schema: gheSchema }) body: GheInput): Promise<Ghe> {
    return this.service.suaGhe(gheId, body);
  }
}

@Module({ controllers: [NhanVienController], providers: [NhanVienService] })
export class NhanVienModule {}
