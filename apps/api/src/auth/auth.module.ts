import {
  Body,
  Controller,
  Get,
  HttpCode,
  Inject,
  Injectable,
  Module,
  Post,
  Res,
  UnauthorizedException,
} from '@nestjs/common';
import { dangNhapSchema, type DangNhapInput, type NguoiDung } from '@nhakhoa/shared';
import type { Response } from 'express';
import { sql } from 'kysely';
import {
  CongKhai,
  kyPhien,
  NguoiDungHienTai,
  type NguoiDungPhien,
  TEN_COOKIE,
  thoiHanPhienGiay,
} from '../common/xac-thuc.js';
import { type Db, KYSELY } from '../database/database.module.js';

@Injectable()
export class AuthService {
  constructor(@Inject(KYSELY) private readonly db: Db) {}

  /** Kiểm tra mật khẩu ngay trong PostgreSQL bằng crypt() của pgcrypto (hash bcrypt có sẵn) */
  async dangNhap(input: DangNhapInput): Promise<NguoiDung> {
    const tk = await this.db
      .selectFrom('tai_khoan as tk')
      .innerJoin('nhan_vien as nv', 'nv.id', 'tk.nhan_vien_id')
      .select([
        'nv.id',
        'nv.ho_ten',
        'nv.vai_tro',
        'nv.dang_lam_viec',
        'tk.ten_dang_nhap',
        'tk.bi_khoa',
        sql<boolean>`tk.mat_khau_hash = crypt(${input.mat_khau}, tk.mat_khau_hash)`.as('dung_mat_khau'),
      ])
      .where('tk.ten_dang_nhap', '=', input.ten_dang_nhap)
      .executeTakeFirst();

    // Cùng một thông báo cho sai tên / sai mật khẩu để không lộ tài khoản nào tồn tại
    if (!tk || !tk.dung_mat_khau) throw new UnauthorizedException('Sai tên đăng nhập hoặc mật khẩu');
    if (tk.bi_khoa || !tk.dang_lam_viec) throw new UnauthorizedException('Tài khoản đã bị khóa');

    await this.db
      .updateTable('tai_khoan')
      .set({ lan_dang_nhap_cuoi: sql`now()` })
      .where('nhan_vien_id', '=', tk.id)
      .execute();
    return { id: tk.id, ho_ten: tk.ho_ten, vai_tro: tk.vai_tro, ten_dang_nhap: tk.ten_dang_nhap };
  }
}

@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @CongKhai()
  @Post('dang-nhap')
  @HttpCode(200)
  async dangNhap(
    @Body({ schema: dangNhapSchema }) body: DangNhapInput,
    @Res({ passthrough: true }) res: Response,
  ): Promise<NguoiDung> {
    const nd = await this.auth.dangNhap(body);
    res.cookie(TEN_COOKIE, await kyPhien(nd), {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      path: '/',
      maxAge: thoiHanPhienGiay() * 1000,
    });
    return nd;
  }

  @CongKhai()
  @Post('dang-xuat')
  @HttpCode(204)
  dangXuat(@Res({ passthrough: true }) res: Response): void {
    res.clearCookie(TEN_COOKIE, { path: '/' });
  }

  @Get('toi')
  toi(@NguoiDungHienTai() nd: NguoiDungPhien): NguoiDung {
    return nd;
  }
}

@Module({ controllers: [AuthController], providers: [AuthService] })
export class AuthModule {}
