import {
  type CanActivate,
  createParamDecorator,
  type ExecutionContext,
  ForbiddenException,
  Inject,
  Injectable,
  SetMetadata,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { NguoiDung, VaiTro } from '@nhakhoa/shared';
import type { Request } from 'express';
import { jwtVerify, SignJWT } from 'jose';
import { type Db, KYSELY } from '../database/database.module.js';

export const TEN_COOKIE = 'nkaz_phien';

export interface NguoiDungPhien extends NguoiDung {}

declare module 'express' {
  interface Request {
    nguoiDung?: NguoiDungPhien;
  }
}

function khoaBiMat(): Uint8Array {
  const s = process.env.JWT_SECRET;
  if (!s || s.length < 32) throw new Error('JWT_SECRET thiếu hoặc quá ngắn (≥ 32 ký tự)');
  return new TextEncoder().encode(s);
}

export function thoiHanPhienGiay(): number {
  const v = process.env.JWT_HET_HAN ?? '12h';
  const m = /^(\d+)([smhd])$/.exec(v);
  if (!m) return 12 * 3600;
  return Number(m[1]) * { s: 1, m: 60, h: 3600, d: 86400 }[m[2] as 's' | 'm' | 'h' | 'd'];
}

export async function kyPhien(nd: NguoiDungPhien): Promise<string> {
  return new SignJWT({ vai_tro: nd.vai_tro, ho_ten: nd.ho_ten, ten_dang_nhap: nd.ten_dang_nhap })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(String(nd.id))
    .setIssuedAt()
    .setExpirationTime(`${thoiHanPhienGiay()}s`)
    .sign(khoaBiMat());
}

async function docPhien(token: string): Promise<NguoiDungPhien> {
  const { payload } = await jwtVerify(token, khoaBiMat(), { algorithms: ['HS256'] });
  return {
    id: Number(payload.sub),
    vai_tro: payload.vai_tro as VaiTro,
    ho_ten: String(payload.ho_ten),
    ten_dang_nhap: String(payload.ten_dang_nhap),
  };
}

// ---------------------------------------------------------------------
// Decorator
// ---------------------------------------------------------------------
const KHOA_CONG_KHAI = 'congKhai';
const KHOA_VAI_TRO = 'vaiTro';

/** Route không cần đăng nhập */
export const CongKhai = () => SetMetadata(KHOA_CONG_KHAI, true);

/** Chỉ các vai trò này được gọi. Quản lý luôn được phép (GĐ-03). */
export const ChoPhep = (...vaiTro: VaiTro[]) => SetMetadata(KHOA_VAI_TRO, vaiTro);

/** Lấy người dùng đang đăng nhập */
export const NguoiDungHienTai = createParamDecorator((_: unknown, ctx: ExecutionContext): NguoiDungPhien => {
  const req = ctx.switchToHttp().getRequest<Request>();
  if (!req.nguoiDung) throw new UnauthorizedException('Chưa đăng nhập');
  return req.nguoiDung;
});

// ---------------------------------------------------------------------
// Guard toàn cục: xác thực phiên (cookie httpOnly hoặc Bearer) + phân quyền
// ---------------------------------------------------------------------
@Injectable()
export class XacThucGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    @Inject(KYSELY) private readonly db: Db,
  ) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    const dich = [ctx.getHandler(), ctx.getClass()];
    if (this.reflector.getAllAndOverride<boolean>(KHOA_CONG_KHAI, dich)) return true;

    const req = ctx.switchToHttp().getRequest<Request>();
    const header = req.headers.authorization;
    const token =
      (req.cookies as Record<string, string> | undefined)?.[TEN_COOKIE] ??
      (header?.startsWith('Bearer ') ? header.slice(7) : undefined);
    if (!token) throw new UnauthorizedException('Chưa đăng nhập');

    try {
      req.nguoiDung = await docPhien(token);
    } catch {
      throw new UnauthorizedException('Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại');
    }

    // Khóa tài khoản / nghỉ việc / đổi vai trò (UC30) có hiệu lực ngay, không chờ phiên hết hạn
    const tk = await this.db
      .selectFrom('tai_khoan as tk')
      .innerJoin('nhan_vien as nv', 'nv.id', 'tk.nhan_vien_id')
      .select(['tk.bi_khoa', 'nv.dang_lam_viec', 'nv.vai_tro', 'nv.ho_ten'])
      .where('tk.nhan_vien_id', '=', req.nguoiDung.id)
      .executeTakeFirst();
    if (!tk || tk.bi_khoa || !tk.dang_lam_viec) throw new UnauthorizedException('Tài khoản đã bị khóa');
    req.nguoiDung = { ...req.nguoiDung, vai_tro: tk.vai_tro, ho_ten: tk.ho_ten };

    const vaiTro = this.reflector.getAllAndOverride<VaiTro[] | undefined>(KHOA_VAI_TRO, dich);
    if (vaiTro && req.nguoiDung.vai_tro !== 'quan_ly' && !vaiTro.includes(req.nguoiDung.vai_tro)) {
      throw new ForbiddenException('Bạn không có quyền thực hiện thao tác này');
    }
    return true;
  }
}
