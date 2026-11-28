// Hằng số và nhãn tiếng Việt khớp với các ENUM trong database/02_schema.sql

export const VAI_TRO = ['le_tan', 'bac_si', 'quan_ly'] as const;
export type VaiTro = (typeof VAI_TRO)[number];
export const NHAN_VAI_TRO: Record<VaiTro, string> = {
  le_tan: 'Lễ tân',
  bac_si: 'Bác sĩ',
  quan_ly: 'Quản lý',
};

export const TRANG_THAI_LICH_HEN = ['da_dat', 'da_xac_nhan', 'da_den', 'da_kham', 'da_huy', 'khong_den'] as const;
export type TrangThaiLichHen = (typeof TRANG_THAI_LICH_HEN)[number];
export const NHAN_TRANG_THAI_LICH_HEN: Record<TrangThaiLichHen, string> = {
  da_dat: 'Đã đặt',
  da_xac_nhan: 'Đã xác nhận',
  da_den: 'Đã đến',
  da_kham: 'Đã khám',
  da_huy: 'Đã hủy',
  khong_den: 'Không đến',
};

export const BEN_HUY = ['benh_nhan', 'phong_kham'] as const;
export type BenHuy = (typeof BEN_HUY)[number];
export const NHAN_BEN_HUY: Record<BenHuy, string> = {
  benh_nhan: 'Bệnh nhân hủy',
  phong_kham: 'Phòng khám hủy',
};

export const GIOI_TINH = ['nam', 'nu', 'khac'] as const;
export type GioiTinh = (typeof GIOI_TINH)[number];
export const NHAN_GIOI_TINH: Record<GioiTinh, string> = { nam: 'Nam', nu: 'Nữ', khac: 'Khác' };

export const PHAM_VI_DIEU_TRI = ['rang', 'ham_tren', 'ham_duoi', 'toan_ham', 'khong_theo_rang'] as const;
export type PhamViDieuTri = (typeof PHAM_VI_DIEU_TRI)[number];
export const NHAN_PHAM_VI: Record<PhamViDieuTri, string> = {
  rang: 'Theo răng',
  ham_tren: 'Hàm trên',
  ham_duoi: 'Hàm dưới',
  toan_ham: 'Toàn hàm',
  khong_theo_rang: 'Không theo răng',
};

export const HINH_THUC_THANH_TOAN = ['tien_mat', 'chuyen_khoan'] as const;
export type HinhThucThanhToan = (typeof HINH_THUC_THANH_TOAN)[number];
export const NHAN_HINH_THUC: Record<HinhThucThanhToan, string> = {
  tien_mat: 'Tiền mặt',
  chuyen_khoan: 'Chuyển khoản',
};

export const TRANG_THAI_LIEU_TRINH = ['dang_lam', 'tam_dung', 'hoan_thanh', 'da_huy'] as const;
export type TrangThaiLieuTrinh = (typeof TRANG_THAI_LIEU_TRINH)[number];
export const NHAN_TRANG_THAI_LIEU_TRINH: Record<TrangThaiLieuTrinh, string> = {
  dang_lam: 'Đang làm',
  tam_dung: 'Tạm dừng',
  hoan_thanh: 'Hoàn thành',
  da_huy: 'Đã hủy',
};

/** Khung hẹn 30 phút (GĐ-04) */
export const PHUT_MOI_KHUNG = 30;

/** Tuổi dưới mức này phải có người giám hộ và ngày sinh (QĐ-02) */
export const TUOI_CAN_GIAM_HO = 15;

// ---------------------------------------------------------------------
// Số răng theo ký hiệu FDI (GĐ-09): vĩnh viễn 11–48, răng sữa 51–85
// ---------------------------------------------------------------------
export const RANG_VINH_VIEN: number[] = [1, 2, 3, 4].flatMap((q) =>
  [1, 2, 3, 4, 5, 6, 7, 8].map((r) => q * 10 + r),
);
export const RANG_SUA: number[] = [5, 6, 7, 8].flatMap((q) => [1, 2, 3, 4, 5].map((r) => q * 10 + r));

export function laSoRangFdi(n: number): boolean {
  const q = Math.floor(n / 10);
  const r = n % 10;
  return (q >= 1 && q <= 4 && r >= 1 && r <= 8) || (q >= 5 && q <= 8 && r >= 1 && r <= 5);
}

// ---------------------------------------------------------------------
// Giai đoạn 2: nhắc lịch, SMS, kho
// ---------------------------------------------------------------------
export const KET_QUA_NHAC_LICH = ['da_xac_nhan', 'khong_nghe_may', 'xin_doi', 'xin_huy'] as const;
export type KetQuaNhacLich = (typeof KET_QUA_NHAC_LICH)[number];
export const NHAN_KET_QUA_NHAC_LICH: Record<KetQuaNhacLich, string> = {
  da_xac_nhan: 'Đã xác nhận',
  khong_nghe_may: 'Không nghe máy',
  xin_doi: 'Xin đổi lịch',
  xin_huy: 'Xin hủy',
};

export const TRANG_THAI_SMS = ['cho_gui', 'da_gui', 'that_bai', 'nhan_tay'] as const;
export type TrangThaiSms = (typeof TRANG_THAI_SMS)[number];
export const NHAN_TRANG_THAI_SMS: Record<TrangThaiSms, string> = {
  cho_gui: 'Chờ nhắn',
  da_gui: 'Đã gửi',
  that_bai: 'Không gửi được',
  nhan_tay: 'Đã nhắn tay',
};

export const LOAI_MAT_HANG = ['thuoc', 'vat_tu'] as const;
export type LoaiMatHang = (typeof LOAI_MAT_HANG)[number];
export const NHAN_LOAI_MAT_HANG: Record<LoaiMatHang, string> = { thuoc: 'Thuốc', vat_tu: 'Vật tư' };

export const LOAI_GIAO_DICH_KHO = ['nhap', 'xuat_dieu_tri', 'xuat_thuoc', 'hoan_tra', 'huy_hong', 'dieu_chinh'] as const;
export type LoaiGiaoDichKho = (typeof LOAI_GIAO_DICH_KHO)[number];
export const NHAN_LOAI_GIAO_DICH_KHO: Record<LoaiGiaoDichKho, string> = {
  nhap: 'Nhập kho',
  xuat_dieu_tri: 'Dùng khi điều trị',
  xuat_thuoc: 'Bán theo đơn',
  hoan_tra: 'Hoàn kho',
  huy_hong: 'Hủy hỏng / hết hạn',
  dieu_chinh: 'Kiểm kê điều chỉnh',
};

/** Số hồ sơ giấy cần số hóa (đặc tả: 4.100 hồ sơ, GĐ-15) */
export const SO_HO_SO_GIAY = 4100;

/** Ảnh scan hồ sơ giấy (UC10) */
export const ANH_SCAN_TOI_DA_MB = 5;
export const ANH_SCAN_KIEU = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'] as const;
