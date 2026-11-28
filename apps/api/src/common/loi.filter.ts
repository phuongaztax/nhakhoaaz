import {
  type ArgumentsHost,
  BadRequestException,
  Catch,
  type ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import type { StandardSchemaV1 } from '@standard-schema/spec';
import { ANH_SCAN_TOI_DA_MB, type LoiApi } from '@nhakhoa/shared';
import type { Response } from 'express';

/** Lỗi kiểm tra đầu vào (zod) → { message, loi: [{ path, message }] } */
export function taoLoiKiemTra(issues: readonly StandardSchemaV1.Issue[]) {
  const loi = issues.map((i) => ({
    path: (i.path ?? []).map((p) => (typeof p === 'object' ? String(p.key) : String(p))).join('.'),
    message: i.message,
  }));
  return new BadRequestException({ message: loi[0]?.message ?? 'Dữ liệu không hợp lệ', loi } satisfies LoiApi);
}

/** Thông báo thân thiện cho ràng buộc trong database/02_schema.sql và 05_sua_loi_rang_buoc.sql */
const THONG_BAO_RANG_BUOC: Record<string, string> = {
  ux_lich_hen_bac_si: 'Bác sĩ đã có lịch hẹn ở khung giờ này',
  ux_lich_hen_ghe: 'Ghế đã có lịch hẹn ở khung giờ này',
  ux_lich_hen_benh_nhan: 'Bệnh nhân đã có lịch hẹn ở khung giờ này',
  ck_lich_hen_khung_30: 'Giờ hẹn phải đúng khung 30 phút',
  ck_lich_hen_huy_day_du: 'Hủy lịch phải ghi lý do, bên hủy và người ghi nhận',
  ck_so_rang_fdi: 'Số răng không đúng ký hiệu FDI',
  ck_rang_bat_buoc: 'Phạm vi "Theo răng" phải ghi số răng, phạm vi khác thì không',
  ck_lieu_trinh_buoi: 'Dòng thuộc liệu trình phải có số buổi',
  ck_giam_gia_hop_le: 'Giảm giá vượt quá giá trị dòng',
  ux_hoa_don_phieu: 'Phiếu điều trị này đã có hóa đơn',
  ux_hoa_don_lieu_trinh: 'Liệu trình này đã có hóa đơn',
  phieu_dieu_tri_lich_hen_id_key: 'Lịch hẹn này đã có phiếu điều trị',
  phieu_dieu_tri_bac_si_pkey: 'Bác sĩ này đã có trong phiếu',
  ux_phieu_mot_bac_si_chinh: 'Phiếu chỉ có một bác sĩ chính',
  ex_bang_gia_khong_chong: 'Khoảng hiệu lực bảng giá bị chồng nhau',
  ex_ca_truc_khong_chong: 'Ca trực bị chồng giờ',
  tai_khoan_ten_dang_nhap_key: 'Tên đăng nhập đã tồn tại',
  benh_nhan_so_dien_thoai_check: 'Số điện thoại không hợp lệ',
  ck_dau_so_luong: 'Số lượng nhập/xuất kho không hợp lệ',
  // Giai đoạn 2
  danh_muc_dich_vu_ma_key: 'Mã dịch vụ đã tồn tại',
  mat_hang_ma_key: 'Mã mặt hàng đã tồn tại',
  ghe_ten_key: 'Tên ghế đã tồn tại',
  tai_khoan_nhan_vien_id_key: 'Nhân viên đã có tài khoản',
  doi_soat_cuoi_ngay_ngay_key: 'Ngày này đã đối soát',
  ux_canh_bao_dang_mo: 'Mặt hàng đã có cảnh báo đang mở',
};

interface LoiPostgres {
  code: string;
  message: string;
  constraint?: string;
  column?: string;
  severity?: string;
}

function laLoiPostgres(e: unknown): e is LoiPostgres {
  return (
    typeof e === 'object' &&
    e !== null &&
    'code' in e &&
    typeof (e as { code: unknown }).code === 'string' &&
    'severity' in e
  );
}

function chuyenLoiPostgres(e: LoiPostgres): { status: number; message: string } {
  const theoRangBuoc = e.constraint ? THONG_BAO_RANG_BUOC[e.constraint] : undefined;
  switch (e.code) {
    case 'P0001': // RAISE EXCEPTION trong trigger/hàm — thông báo đã là tiếng Việt
      return { status: HttpStatus.UNPROCESSABLE_ENTITY, message: e.message };
    case '23505':
    case '23P01':
      return { status: HttpStatus.CONFLICT, message: theoRangBuoc ?? 'Dữ liệu bị trùng' };
    case '23514':
      return { status: HttpStatus.BAD_REQUEST, message: theoRangBuoc ?? 'Dữ liệu vi phạm ràng buộc' };
    case '23503':
      return { status: HttpStatus.BAD_REQUEST, message: theoRangBuoc ?? 'Dữ liệu tham chiếu không tồn tại' };
    case '23502':
      return { status: HttpStatus.BAD_REQUEST, message: `Thiếu dữ liệu bắt buộc${e.column ? `: ${e.column}` : ''}` };
    case '22P02':
    case '22007':
    case '22008':
    case '22003':
      return { status: HttpStatus.BAD_REQUEST, message: 'Giá trị không hợp lệ' };
    default:
      return { status: HttpStatus.INTERNAL_SERVER_ERROR, message: 'Lỗi cơ sở dữ liệu' };
  }
}

@Catch()
export class LoiFilter implements ExceptionFilter {
  private readonly logger = new Logger('Loi');

  catch(exception: unknown, host: ArgumentsHost) {
    const res = host.switchToHttp().getResponse<Response>();

    if (exception instanceof HttpException) {
      const status = exception.getStatus();
      if (status === HttpStatus.PAYLOAD_TOO_LARGE) {
        res.status(status).json({ message: `File quá lớn (tối đa ${ANH_SCAN_TOI_DA_MB} MB)` } satisfies LoiApi);
        return;
      }
      const body = exception.getResponse();
      if (typeof body === 'object' && body !== null && 'loi' in body) {
        res.status(status).json(body);
        return;
      }
      const message =
        typeof body === 'string'
          ? body
          : Array.isArray((body as { message?: unknown }).message)
            ? ((body as { message: string[] }).message[0] ?? exception.message)
            : ((body as { message?: string }).message ?? exception.message);
      res.status(status).json({ message } satisfies LoiApi);
      return;
    }

    if (laLoiPostgres(exception)) {
      const { status, message } = chuyenLoiPostgres(exception);
      if (status >= 500) this.logger.error(`${exception.code} ${exception.message}`);
      res.status(status).json({ message } satisfies LoiApi);
      return;
    }

    this.logger.error(exception instanceof Error ? (exception.stack ?? exception.message) : String(exception));
    res.status(HttpStatus.INTERNAL_SERVER_ERROR).json({ message: 'Lỗi máy chủ' } satisfies LoiApi);
  }
}
