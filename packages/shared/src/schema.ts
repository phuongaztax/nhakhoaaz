// Schema kiểm tra dữ liệu gửi lên API (dùng ở cả form web và controller api)
import { z } from 'zod';
import { homNay } from './dinh-dang.js';
import {
  BEN_HUY,
  GIOI_TINH,
  HINH_THUC_THANH_TOAN,
  KET_QUA_NHAC_LICH,
  LOAI_MAT_HANG,
  PHAM_VI_DIEU_TRI,
  TUOI_CAN_GIAM_HO,
  VAI_TRO,
  laSoRangFdi,
} from './hang-so.js';

// Thông báo lỗi mặc định của zod bằng tiếng Việt (áp dụng cho cả api và web)
z.config(z.locales.vi());

const chuoi =(max: number) => z.string().trim().min(1, 'Không được để trống').max(max);
const chuoiTuyChon = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((s) => (s === '' ? undefined : s))
    .optional();

export const id = z.coerce.number().int().positive();
export const ngay = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Ngày dạng YYYY-MM-DD');
export const thang = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'Tháng dạng YYYY-MM');
export const khungGio = z
  .string()
  .regex(/^([01]\d|2[0-3]):(00|30)(:00)?$/, 'Giờ phải đúng khung 30 phút (HH:00 hoặc HH:30)')
  .transform((s) => s.slice(0, 5));
export const soDienThoai = z
  .string()
  .trim()
  .transform((s) => s.replace(/[\s.-]/g, ''))
  .pipe(z.string().regex(/^\+?[0-9]{9,14}$/, 'Số điện thoại không hợp lệ'));
export const tien = z.coerce.number().int('Số tiền phải là số nguyên (VNĐ)').nonnegative();

// ---------------------------------------------------------------------
// Đăng nhập
// ---------------------------------------------------------------------
export const dangNhapSchema = z.object({
  ten_dang_nhap: chuoi(50),
  mat_khau: z.string().min(1, 'Nhập mật khẩu').max(200),
});
export type DangNhapInput = z.infer<typeof dangNhapSchema>;

// ---------------------------------------------------------------------
// Bệnh nhân (UC07, UC08, QĐ-02)
// ---------------------------------------------------------------------
const benhNhanCoBan = z.object({
  ho_ten: chuoi(100),
  nam_sinh: z.coerce.number().int().min(1900).max(2100),
  ngay_sinh: ngay.optional().or(z.literal('').transform(() => undefined)),
  gioi_tinh: z.enum(GIOI_TINH).optional(),
  so_dien_thoai: soDienThoai,
  dia_chi: chuoiTuyChon(300),
  nguoi_giam_ho_ten: chuoiTuyChon(100),
  quan_he_giam_ho: chuoiTuyChon(30),
  tien_su_benh: chuoiTuyChon(1000),
  di_ung: chuoiTuyChon(500),
  ghi_chu: chuoiTuyChon(1000),
  /** Có hồ sơ giấy cũ (UC10, GĐ-15): ngày khám cuối ghi trên phiếu giấy */
  ngay_kham_cuoi_ho_so_giay: ngay.optional().or(z.literal('').transform(() => undefined)),
});

function kiemTraBenhNhan(
  v: Partial<z.infer<typeof benhNhanCoBan>>,
  ctx: z.RefinementCtx,
  namHienTai = new Date().getFullYear(),
) {
  if (v.ngay_sinh && v.nam_sinh && Number(v.ngay_sinh.slice(0, 4)) !== v.nam_sinh) {
    ctx.addIssue({ code: 'custom', path: ['ngay_sinh'], message: 'Ngày sinh không khớp năm sinh' });
  }
  if (v.nam_sinh && namHienTai - v.nam_sinh < TUOI_CAN_GIAM_HO) {
    if (!v.nguoi_giam_ho_ten) {
      ctx.addIssue({ code: 'custom', path: ['nguoi_giam_ho_ten'], message: 'Trẻ dưới 15 tuổi cần người giám hộ' });
    }
    if (!v.ngay_sinh) {
      ctx.addIssue({
        code: 'custom',
        path: ['ngay_sinh'],
        message: 'Trẻ dưới 15 tuổi cần ngày sinh để phân biệt anh chị em dùng chung số',
      });
    }
  }
  if (v.ngay_kham_cuoi_ho_so_giay && v.ngay_kham_cuoi_ho_so_giay > homNay()) {
    ctx.addIssue({ code: 'custom', path: ['ngay_kham_cuoi_ho_so_giay'], message: 'Ngày khám cuối không được ở tương lai' });
  }
  if (v.nguoi_giam_ho_ten && !v.quan_he_giam_ho) {
    ctx.addIssue({ code: 'custom', path: ['quan_he_giam_ho'], message: 'Ghi quan hệ với người giám hộ' });
  }
}

export const benhNhanTaoSchema = benhNhanCoBan.superRefine((v, ctx) => kiemTraBenhNhan(v, ctx));
export type BenhNhanTaoInput = z.infer<typeof benhNhanTaoSchema>;

/** UC10 — số hóa hồ sơ giấy: bắt buộc tên, SĐT, năm sinh, ngày khám cuối (GĐ-15) */
export const benhNhanSoHoaSchema = benhNhanCoBan
  .extend({ ngay_kham_cuoi_ho_so_giay: ngay })
  .superRefine((v, ctx) => kiemTraBenhNhan(v, ctx));
export type BenhNhanSoHoaInput = z.infer<typeof benhNhanSoHoaSchema>;

export const benhNhanSuaSchema = benhNhanCoBan.partial();
export type BenhNhanSuaInput = z.infer<typeof benhNhanSuaSchema>;

export const timBenhNhanSchema = z.object({
  q: z.string().trim().min(2, 'Nhập ít nhất 2 ký tự').max(100),
});

// ---------------------------------------------------------------------
// Lịch hẹn (UC01–UC04, UC09, UC17)
// ---------------------------------------------------------------------
export const khungTrongSchema = z.object({
  ngay,
  bac_si_id: id.optional(),
  /** Bỏ các khung bệnh nhân này đã có lịch */
  benh_nhan_id: id.optional(),
});

export const lichHenTaoSchema = z.object({
  benh_nhan_id: id,
  bac_si_id: id,
  ghe_id: id.optional(),
  ngay,
  gio_bat_dau: khungGio,
  dich_vu_du_kien_id: id.optional(),
  noi_dung: chuoiTuyChon(500),
  lieu_trinh_id: id.optional(),
  la_khach_vang_lai: z.boolean().optional(),
});
export type LichHenTaoInput = z.infer<typeof lichHenTaoSchema>;

export const lichHenDoiSchema = z.object({
  bac_si_id: id,
  ghe_id: id.optional(),
  ngay,
  gio_bat_dau: khungGio,
});
export type LichHenDoiInput = z.infer<typeof lichHenDoiSchema>;

export const lichHenHuySchema = z.object({
  ben_huy: z.enum(BEN_HUY),
  ly_do_huy_id: id,
  ghi_chu: chuoiTuyChon(500),
});
export type LichHenHuyInput = z.infer<typeof lichHenHuySchema>;

// ---------------------------------------------------------------------
// Phiếu điều trị (UC11–UC18)
// ly_do_sua: bắt buộc khi phiếu đã hoàn tất (QĐ-10) — API kiểm tra
// ---------------------------------------------------------------------
export const lyDoSua = chuoiTuyChon(500);

export const phieuTaoSchema = z.object({ lich_hen_id: id });

export const phieuSuaSchema = z.object({
  chan_doan: z.string().trim().max(2000).optional(),
  ghi_chu: z.string().trim().max(2000).optional(),
  ly_do_sua: lyDoSua,
});
export type PhieuSuaInput = z.infer<typeof phieuSuaSchema>;

export const dongDieuTriSchema = z
  .object({
    dich_vu_id: id,
    pham_vi: z.enum(PHAM_VI_DIEU_TRI),
    so_rang: z.coerce.number().int().optional(),
    bac_si_thuc_hien_id: id,
    lieu_trinh_id: id.optional(),
    so_luong: z.coerce.number().int().min(1).max(32).default(1),
    ghi_chu: chuoiTuyChon(500),
    ly_do_sua: lyDoSua,
  })
  .superRefine((v, ctx) => {
    if (v.pham_vi === 'rang' && v.so_rang === undefined) {
      ctx.addIssue({ code: 'custom', path: ['so_rang'], message: 'Chọn số răng' });
    }
    if (v.pham_vi !== 'rang' && v.so_rang !== undefined) {
      ctx.addIssue({ code: 'custom', path: ['so_rang'], message: 'Chỉ ghi số răng khi phạm vi là "Theo răng"' });
    }
    if (v.so_rang !== undefined && !laSoRangFdi(v.so_rang)) {
      ctx.addIssue({ code: 'custom', path: ['so_rang'], message: 'Số răng không đúng ký hiệu FDI' });
    }
  });
export type DongDieuTriInput = z.infer<typeof dongDieuTriSchema>;

export const donThuocSchema = z.object({
  mat_hang_id: id,
  lieu_dung: chuoi(300),
  so_luong: z.coerce.number().positive().max(1000),
  ghi_chu: chuoiTuyChon(300),
  ly_do_sua: lyDoSua,
});
export type DonThuocInput = z.infer<typeof donThuocSchema>;

export const xoaTrongPhieuSchema = z.object({ ly_do_sua: lyDoSua });

export const lieuTrinhTaoSchema = z.object({
  benh_nhan_id: id,
  dich_vu_id: id,
  bac_si_phu_trach_id: id,
  ten: chuoi(150),
  tong_gia: tien,
  so_buoi_du_kien: z.coerce.number().int().min(1).max(100),
  ghi_chu: chuoiTuyChon(500),
});
export type LieuTrinhTaoInput = z.infer<typeof lieuTrinhTaoSchema>;

// ---------------------------------------------------------------------
// Hóa đơn & thu tiền (UC19–UC23, QĐ-03, QĐ-11)
// ---------------------------------------------------------------------
export const hoaDonTaoSchema = z.object({ phieu_dieu_tri_id: id });

export const giamGiaSchema = z.object({
  kieu: z.enum(['tien', 'phan_tram']),
  gia_tri: z.coerce.number().nonnegative(),
  ly_do: chuoi(300),
});
export type GiamGiaInput = z.infer<typeof giamGiaSchema>;

export const thanhToanSchema = z.object({
  so_tien: tien.refine((n) => n > 0, 'Số tiền phải lớn hơn 0'),
  hinh_thuc: z.enum(HINH_THUC_THANH_TOAN),
  ma_giao_dich_nh: chuoiTuyChon(50),
  ghi_chu: chuoiTuyChon(300),
});
export type ThanhToanInput = z.infer<typeof thanhToanSchema>;

// ---------------------------------------------------------------------
// Vật tư dùng thêm trong buổi khám (UC16)
// ---------------------------------------------------------------------
export const vatTuSuDungSchema = z.object({
  mat_hang_id: id,
  so_luong: z.coerce.number().positive().max(1000),
  ly_do_sua: lyDoSua,
});
export type VatTuSuDungInput = z.infer<typeof vatTuSuDungSchema>;

// ---------------------------------------------------------------------
// Nhắc lịch & SMS (UC05, UC06)
// ---------------------------------------------------------------------
export const nhacLichSchema = z.object({
  lich_hen_id: id,
  ket_qua: z.enum(KET_QUA_NHAC_LICH),
  ghi_chu: chuoiTuyChon(300),
});
export type NhacLichInput = z.infer<typeof nhacLichSchema>;

export const smsThatBaiSchema = z.object({ loi: chuoi(300) });

// ---------------------------------------------------------------------
// Đối soát cuối ngày (UC24)
// ---------------------------------------------------------------------
export const doiSoatSchema = z.object({
  ngay,
  tien_mat_dem: tien,
  ghi_chu: chuoiTuyChon(500),
});
export type DoiSoatInput = z.infer<typeof doiSoatSchema>;

// ---------------------------------------------------------------------
// Ca trực (UC25)
// ---------------------------------------------------------------------
const gioPhut = z
  .string()
  .regex(/^([01]\d|2[0-3]):[0-5]\d(:00)?$/, 'Giờ dạng HH:MM')
  .transform((s) => s.slice(0, 5));

export const caTrucSchema = z
  .object({
    nhan_vien_id: id,
    ngay,
    gio_bat_dau: gioPhut,
    gio_ket_thuc: gioPhut,
    ghi_chu: chuoiTuyChon(300),
  })
  .refine((v) => v.gio_ket_thuc > v.gio_bat_dau, { path: ['gio_ket_thuc'], message: 'Giờ kết thúc phải sau giờ bắt đầu' });
export type CaTrucInput = z.infer<typeof caTrucSchema>;

export const khoangNgaySchema = z
  .object({ tu: ngay, den: ngay })
  .refine((v) => v.den >= v.tu, { path: ['den'], message: 'Ngày kết thúc phải sau ngày bắt đầu' });

/** Sao chép toàn bộ ca của tuần nguồn sang tuần đích (ngày đầu tuần, thứ Hai) */
export const saoChepCaSchema = z
  .object({ tuan_nguon: ngay, tuan_dich: ngay })
  .refine((v) => v.tuan_nguon !== v.tuan_dich, { path: ['tuan_dich'], message: 'Chọn tuần khác tuần nguồn' });
export type SaoChepCaInput = z.infer<typeof saoChepCaSchema>;

// ---------------------------------------------------------------------
// Bảng giá & danh mục dịch vụ (UC26)
// ---------------------------------------------------------------------
const maDanhMuc = z
  .string()
  .trim()
  .min(1, 'Không được để trống')
  .max(20)
  .regex(/^[A-Za-z0-9_-]+$/, 'Mã chỉ gồm chữ không dấu, số, - hoặc _')
  .transform((s) => s.toUpperCase());

export const datGiaSchema = z.object({
  dich_vu_id: id,
  don_gia: tien,
  hieu_luc_tu: ngay,
  ghi_chu: chuoiTuyChon(300),
});
export type DatGiaInput = z.infer<typeof datGiaSchema>;

export const dichVuSchema = z
  .object({
    ma: maDanhMuc,
    ten: chuoi(150),
    nhom: chuoiTuyChon(50),
    theo_rang: z.boolean(),
    la_goi_lieu_trinh: z.boolean(),
    so_buoi_mac_dinh: z.coerce.number().int().min(1).max(100).optional(),
    so_khung_du_kien: z.coerce.number().int().min(1).max(8).default(1),
    dang_su_dung: z.boolean().default(true),
    /** Giá ban đầu khi tạo mới (áp dụng từ hôm nay) */
    don_gia: tien.optional(),
  })
  .refine((v) => !v.la_goi_lieu_trinh || v.so_buoi_mac_dinh !== undefined, {
    path: ['so_buoi_mac_dinh'],
    message: 'Gói liệu trình cần số buổi mặc định',
  });
export type DichVuInput = z.infer<typeof dichVuSchema>;

export const dinhMucSchema = z.object({
  dong: z
    .array(z.object({ mat_hang_id: id, so_luong: z.coerce.number().positive().max(1000) }))
    .max(30)
    .refine((d) => new Set(d.map((x) => x.mat_hang_id)).size === d.length, 'Mỗi vật tư chỉ ghi một lần'),
});
export type DinhMucInput = z.infer<typeof dinhMucSchema>;

// ---------------------------------------------------------------------
// Kho (UC27, UC28)
// ---------------------------------------------------------------------
export const matHangSchema = z
  .object({
    ma: maDanhMuc,
    ten: chuoi(150),
    loai: z.enum(LOAI_MAT_HANG),
    don_vi_tinh: chuoi(20),
    nguong_canh_bao: z.coerce.number().nonnegative().max(100000),
    gia_ban: tien.optional(),
    dang_su_dung: z.boolean().default(true),
  })
  .refine((v) => v.loai === 'vat_tu' || v.gia_ban !== undefined, { path: ['gia_ban'], message: 'Thuốc cần giá bán' });
export type MatHangInput = z.infer<typeof matHangSchema>;

const soLuongKho = z.coerce.number().positive().max(1000000);

export const nhapKhoSchema = z.object({
  mat_hang_id: id,
  so_luong: soLuongKho,
  don_gia: tien.optional(),
  nha_cung_cap: chuoiTuyChon(150),
  ghi_chu: chuoiTuyChon(300),
});
export type NhapKhoInput = z.infer<typeof nhapKhoSchema>;

export const huyHongSchema = z.object({
  mat_hang_id: id,
  so_luong: soLuongKho,
  ghi_chu: chuoi(300),
});
export type HuyHongInput = z.infer<typeof huyHongSchema>;

export const kiemKeSchema = z.object({
  mat_hang_id: id,
  so_dem: z.coerce.number().nonnegative().max(1000000),
  ghi_chu: chuoiTuyChon(300),
});
export type KiemKeInput = z.infer<typeof kiemKeSchema>;

// ---------------------------------------------------------------------
// Nhân viên, tài khoản, ghế (UC30)
// ---------------------------------------------------------------------
export const matKhauMoi = z
  .string()
  .min(8, 'Mật khẩu ít nhất 8 ký tự')
  .max(100)
  .refine((s) => /[A-Za-z]/.test(s) && /\d/.test(s), 'Mật khẩu cần có cả chữ và số');

const tuyChonRong = <T extends z.ZodType>(s: T) => s.optional().or(z.literal('').transform(() => undefined));

export const nhanVienSchema = z.object({
  ho_ten: chuoi(100),
  vai_tro: z.enum(VAI_TRO),
  so_dien_thoai: tuyChonRong(soDienThoai),
  email: tuyChonRong(z.email('Email không hợp lệ').max(100)),
  chuyen_mon: chuoiTuyChon(100),
  la_ban_thoi_gian: z.boolean().default(false),
  ngay_vao_lam: tuyChonRong(ngay),
  dang_lam_viec: z.boolean().default(true),
});
export type NhanVienInput = z.infer<typeof nhanVienSchema>;

export const taiKhoanTaoSchema = z.object({
  ten_dang_nhap: z
    .string()
    .trim()
    .min(3, 'Tên đăng nhập ít nhất 3 ký tự')
    .max(50)
    .regex(/^[a-z0-9._-]+$/, 'Chỉ gồm chữ thường không dấu, số, dấu chấm, - hoặc _'),
  mat_khau: matKhauMoi,
});
export type TaiKhoanTaoInput = z.infer<typeof taiKhoanTaoSchema>;

export const taiKhoanSuaSchema = z
  .object({ bi_khoa: z.boolean().optional(), mat_khau: matKhauMoi.optional() })
  .refine((v) => v.bi_khoa !== undefined || v.mat_khau !== undefined, 'Không có thay đổi');
export type TaiKhoanSuaInput = z.infer<typeof taiKhoanSuaSchema>;

export const gheSchema = z.object({
  ten: chuoi(20),
  dang_hoat_dong: z.boolean().default(true),
  ghi_chu: chuoiTuyChon(300),
});
export type GheInput = z.infer<typeof gheSchema>;

// ---------------------------------------------------------------------
// Báo cáo
// ---------------------------------------------------------------------
export const thangSchema = z.object({ thang });
export const ngaySchema = z.object({ ngay });
