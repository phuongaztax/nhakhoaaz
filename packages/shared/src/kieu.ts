// Kiểu dữ liệu API trả về (JSON). Thời điểm (timestamptz) là chuỗi ISO,
// ngày là 'YYYY-MM-DD', giờ là 'HH:MM:SS', tiền là number (VNĐ).
import type {
  BenHuy,
  GioiTinh,
  HinhThucThanhToan,
  KetQuaNhacLich,
  LoaiGiaoDichKho,
  LoaiMatHang,
  PhamViDieuTri,
  TrangThaiSms,
  TrangThaiLichHen,
  TrangThaiLieuTrinh,
  VaiTro,
} from './hang-so.js';

export interface LoiApi {
  message: string;
  loi?: { path: string; message: string }[];
}

export interface NguoiDung {
  id: number;
  ho_ten: string;
  vai_tro: VaiTro;
  ten_dang_nhap: string;
}

// ---------------------------------------------------------------------
// Danh mục
// ---------------------------------------------------------------------
export interface DanhMuc {
  bac_si: { id: number; ho_ten: string; chuyen_mon: string | null; la_ban_thoi_gian: boolean }[];
  ghe: { id: number; ten: string }[];
  dich_vu: {
    id: number;
    ma: string;
    ten: string;
    nhom: string | null;
    theo_rang: boolean;
    la_goi_lieu_trinh: boolean;
    so_buoi_mac_dinh: number | null;
    don_gia: number | null;
  }[];
  ly_do_huy: { id: number; ten: string }[];
  thuoc: { id: number; ma: string; ten: string; don_vi_tinh: string; gia_ban: number | null; ton_kho: number }[];
  vat_tu: { id: number; ma: string; ten: string; don_vi_tinh: string; ton_kho: number }[];
  gio_mo_cua: { thu: number; gio_mo: string; gio_dong: string }[];
}

// ---------------------------------------------------------------------
// Bệnh nhân
// ---------------------------------------------------------------------
export interface BenhNhan {
  id: number;
  ma_benh_nhan: string;
  ho_ten: string;
  nam_sinh: number;
  ngay_sinh: string | null;
  gioi_tinh: GioiTinh | null;
  so_dien_thoai: string;
  dia_chi: string | null;
  nguoi_giam_ho_ten: string | null;
  quan_he_giam_ho: string | null;
  tien_su_benh: string | null;
  di_ung: string | null;
  ghi_chu: string | null;
  so_hoa_tu_ho_so_giay: boolean;
  ngay_kham_cuoi_ho_so_giay: string | null;
  co_anh_scan: boolean;
  created_at: string;
}

export interface BenhNhanTimKiem
  extends Pick<
    BenhNhan,
    'id' | 'ma_benh_nhan' | 'ho_ten' | 'nam_sinh' | 'gioi_tinh' | 'so_dien_thoai' | 'nguoi_giam_ho_ten' | 'di_ung'
  > {
  lan_kham_cuoi: string | null;
  con_no: number;
}

export interface PhieuTomTat {
  id: number;
  thoi_gian_kham: string;
  bac_si_ten: string;
  chan_doan: string | null;
  hoan_tat_luc: string | null;
  dong: { dich_vu_ten: string; pham_vi: PhamViDieuTri; so_rang: number | null; bac_si_ten: string }[];
  thuoc: { ten: string; lieu_dung: string; so_luong: number; don_vi_tinh: string }[];
}

export interface BenhNhanChiTiet {
  benh_nhan: BenhNhan;
  cung_so_dien_thoai: Pick<BenhNhan, 'id' | 'ma_benh_nhan' | 'ho_ten' | 'nam_sinh'>[];
  lich_hen: LichHen[];
  lich_su: PhieuTomTat[];
  hoa_don: HoaDonTomTat[];
  lieu_trinh: LieuTrinh[];
  tong_con_no: number;
}

// ---------------------------------------------------------------------
// Lịch hẹn
// ---------------------------------------------------------------------
export interface LichHen {
  id: number;
  ngay: string;
  gio_bat_dau: string;
  gio_ket_thuc: string;
  trang_thai: TrangThaiLichHen;
  benh_nhan_id: number;
  ma_benh_nhan: string;
  benh_nhan_ten: string;
  nam_sinh: number;
  so_dien_thoai: string;
  bac_si_id: number;
  bac_si_ten: string;
  ghe_id: number;
  ghe_ten: string;
  dich_vu_du_kien_id: number | null;
  dich_vu_ten: string | null;
  noi_dung: string | null;
  la_khach_vang_lai: boolean;
  lieu_trinh_id: number | null;
  ben_huy: BenHuy | null;
  ly_do_huy: string | null;
  phieu_id: number | null;
  phieu_hoan_tat: boolean;
  hoa_don_id: number | null;
}

export interface LichNgay {
  ngay: string;
  gio_mo: string | null;
  gio_dong: string | null;
  ngay_nghi: string | null;
  ghe: { id: number; ten: string }[];
  bac_si_truc: { id: number; ho_ten: string; gio_bat_dau: string; gio_ket_thuc: string }[];
  lich: LichHen[];
}

export interface KhungTrong {
  gio: string;
  ghe_trong: { id: number; ten: string }[];
  bac_si_trong: { id: number; ho_ten: string }[];
}

// ---------------------------------------------------------------------
// Phiếu điều trị
// ---------------------------------------------------------------------
export interface LieuTrinh {
  id: number;
  benh_nhan_id: number;
  ten: string;
  dich_vu_ten: string;
  bac_si_phu_trach_id: number;
  bac_si_ten: string;
  tong_gia: number;
  so_buoi_du_kien: number;
  so_buoi_da_lam: number;
  ngay_bat_dau: string;
  trang_thai: TrangThaiLieuTrinh;
  hoa_don_id: number | null;
  da_thu: number;
  con_no: number;
}

export interface PhieuChiTiet {
  id: number;
  lich_hen_id: number;
  benh_nhan: Pick<
    BenhNhan,
    'id' | 'ma_benh_nhan' | 'ho_ten' | 'nam_sinh' | 'gioi_tinh' | 'so_dien_thoai' | 'di_ung' | 'tien_su_benh'
  >;
  ghe_ten: string;
  bac_si_chinh_id: number;
  bac_si_chinh_ten: string;
  thoi_gian_kham: string;
  chan_doan: string | null;
  ghi_chu: string | null;
  hoan_tat_luc: string | null;
  phien_ban: number;
  bac_si: { id: number; ho_ten: string; vai_tro: 'chinh' | 'cung_lam' }[];
  dong: {
    id: number;
    dich_vu_id: number;
    dich_vu_ten: string;
    pham_vi: PhamViDieuTri;
    so_rang: number | null;
    bac_si_thuc_hien_id: number;
    bac_si_ten: string;
    lieu_trinh_id: number | null;
    lieu_trinh_ten: string | null;
    buoi_thu: number | null;
    so_luong: number;
    ghi_chu: string | null;
  }[];
  thuoc: {
    id: number;
    mat_hang_id: number;
    ten: string;
    don_vi_tinh: string;
    lieu_dung: string;
    so_luong: number;
    ghi_chu: string | null;
  }[];
  vat_tu: {
    id: number;
    mat_hang_id: number;
    ten: string;
    don_vi_tinh: string;
    so_luong: number;
    /** true = tự trừ theo định mức của dịch vụ (GĐ-12) */
    tu_dinh_muc: boolean;
    dich_vu_ten: string | null;
  }[];
  lich_su_sua: { phien_ban: number; sua_boi_ten: string; sua_luc: string; ly_do_sua: string | null }[];
  hoa_don_id: number | null;
  lieu_trinh_mo: LieuTrinh[];
}

// ---------------------------------------------------------------------
// Hóa đơn
// ---------------------------------------------------------------------
export interface HoaDonTomTat {
  id: number;
  ma_hoa_don: string;
  ngay_lap: string;
  benh_nhan_id: number;
  benh_nhan_ten: string;
  ma_benh_nhan: string;
  loai: 'phieu' | 'lieu_trinh';
  trang_thai: 'hieu_luc' | 'da_huy';
  tong_tien: number;
  da_thu: number;
  con_no: number;
}

export interface HoaDonChiTiet extends HoaDonTomTat {
  so_dien_thoai: string;
  phieu_dieu_tri_id: number | null;
  lieu_trinh_id: number | null;
  nguoi_lap_ten: string;
  kieu_giam: 'tong' | 'dong' | null;
  ly_do_giam: string | null;
  nguoi_duyet_giam_ten: string | null;
  tong_truoc_giam: number;
  tong_giam: number;
  dong: {
    id: number;
    loai: 'dich_vu' | 'thuoc' | 'lieu_trinh' | 'khac';
    mo_ta: string;
    bac_si_ten: string | null;
    so_luong: number;
    don_gia: number;
    giam_gia: number;
    thanh_tien: number;
  }[];
  thanh_toan: {
    id: number;
    so_tien: number;
    hinh_thuc: HinhThucThanhToan;
    thu_luc: string;
    nguoi_thu_ten: string;
    ma_giao_dich_nh: string | null;
    ghi_chu: string | null;
  }[];
}

export interface PhieuChoLapHoaDon {
  phieu_id: number;
  thoi_gian_kham: string;
  benh_nhan_id: number;
  benh_nhan_ten: string;
  ma_benh_nhan: string;
  bac_si_ten: string;
  so_dong: number;
  so_thuoc: number;
}

// ---------------------------------------------------------------------
// Báo cáo tháng (R1–R8)
// ---------------------------------------------------------------------
export interface BaoCaoThang {
  thang: string;
  r1_doanh_thu_bac_si: { bac_si_id: number; bac_si: string; doanh_thu: number; so_dong_dich_vu: number; so_benh_nhan: number }[];
  r2_khung_trong: {
    ghe: string;
    khung_gio: string;
    so_khung_mo: number;
    so_khung_da_dat: number;
    so_khung_trong: number;
    ty_le_trong_pct: number;
  }[];
  r3_lau_chua_quay_lai: {
    benh_nhan_id: number;
    ma_benh_nhan: string;
    ho_ten: string;
    nam_sinh: number;
    so_dien_thoai: string;
    lan_kham_cuoi: string;
    so_ngay: number;
  }[];
  r3_tong: number;
  r4_huy_lich: { dich_vu: string; ly_do: string; ben_huy: BenHuy; so_lan_huy: number }[];
  r5_cong_no: {
    benh_nhan_id: number;
    ma_benh_nhan: string;
    ho_ten: string;
    so_dien_thoai: string;
    so_hoa_don_con_no: number;
    tong_con_no: number;
    no_tu_ngay: string;
  }[];
  r5_tong: { so_khach: number; tong_con_no: number };
  r6_lieu_trinh_dang_do: {
    lieu_trinh_id: number;
    ten: string;
    ma_benh_nhan: string;
    benh_nhan: string;
    bac_si_phu_trach: string;
    so_buoi_du_kien: number;
    so_buoi_da_lam: number;
    so_buoi_con_lai: number;
    con_no: number | null;
  }[];
  r7_sap_het: { ma: string; ten: string; loai: 'thuoc' | 'vat_tu'; don_vi_tinh: string; ton_kho: number; nguong_canh_bao: number }[];
  r8_doanh_thu_thang: {
    thang: string;
    doanh_thu: number;
    da_thu: number;
    doanh_thu_thang_truoc: number | null;
    thay_doi_pct: number | null;
  }[];
}

// ---------------------------------------------------------------------
// Số hóa hồ sơ giấy (UC10)
// ---------------------------------------------------------------------
export interface ThongKeSoHoa {
  da_so_hoa: number;
  muc_tieu: number;
  hom_nay: number;
  gan_day: (BenhNhanTimKiem & { ngay_kham_cuoi_ho_so_giay: string | null; co_anh_scan: boolean; created_at: string })[];
}

// ---------------------------------------------------------------------
// Nhắc lịch & SMS (UC05, UC06)
// ---------------------------------------------------------------------
export interface NhacLichDong {
  lich_hen: LichHen;
  so_lan_goi: number;
  ket_qua_cuoi: KetQuaNhacLich | null;
  nhac_luc_cuoi: string | null;
  nguoi_goi_cuoi: string | null;
  ghi_chu_cuoi: string | null;
  sms: { id: number; trang_thai: TrangThaiSms } | null;
}

export interface TinNhanSms {
  id: number;
  lich_hen_id: number;
  ngay: string;
  gio_bat_dau: string;
  benh_nhan_id: number;
  benh_nhan_ten: string;
  so_dien_thoai: string;
  noi_dung: string;
  trang_thai: TrangThaiSms;
  loi: string | null;
  tao_luc: string;
  gui_luc: string | null;
}

export interface TrangThaiNhaCungCapSms {
  /** null = chưa tích hợp nhà cung cấp → lễ tân nhắn tay (GĐ-17) */
  nha_cung_cap: string | null;
}

// ---------------------------------------------------------------------
// Đối soát cuối ngày (UC24)
// ---------------------------------------------------------------------
export interface KhoanThuTrongNgay {
  id: number;
  thu_luc: string;
  so_tien: number;
  hinh_thuc: HinhThucThanhToan;
  ma_giao_dich_nh: string | null;
  hoa_don_id: number;
  ma_hoa_don: string;
  benh_nhan_ten: string;
  nguoi_thu_ten: string;
}

export interface DoiSoatDaGhi {
  id: number;
  ngay: string;
  tien_mat_he_thong: number;
  tien_mat_dem: number;
  chenh_lech: number;
  tong_chuyen_khoan: number;
  ghi_chu: string | null;
  nhan_vien_ten: string;
  created_at: string;
}

export interface DoiSoatNgay {
  ngay: string;
  tien_mat_he_thong: number;
  tong_chuyen_khoan: number;
  khoan_thu: KhoanThuTrongNgay[];
  da_doi_soat: DoiSoatDaGhi | null;
}

// ---------------------------------------------------------------------
// Ca trực (UC25)
// ---------------------------------------------------------------------
export interface CaTruc {
  id: number;
  nhan_vien_id: number;
  ho_ten: string;
  vai_tro: VaiTro;
  ngay: string;
  gio_bat_dau: string;
  gio_ket_thuc: string;
  ghi_chu: string | null;
  so_lich_hen: number;
}

// ---------------------------------------------------------------------
// Bảng giá (UC26)
// ---------------------------------------------------------------------
export interface GiaDichVu {
  id: number;
  don_gia: number;
  hieu_luc_tu: string;
  hieu_luc_den: string | null;
  ghi_chu: string | null;
  nguoi_dat: string | null;
}

export interface DichVuBangGia {
  id: number;
  ma: string;
  ten: string;
  nhom: string | null;
  theo_rang: boolean;
  la_goi_lieu_trinh: boolean;
  so_buoi_mac_dinh: number | null;
  so_khung_du_kien: number;
  dang_su_dung: boolean;
  gia_hien_tai: number | null;
  gia_tiep_theo: { id: number; don_gia: number; hieu_luc_tu: string } | null;
  lich_su_gia: GiaDichVu[];
  dinh_muc: { mat_hang_id: number; ten: string; don_vi_tinh: string; so_luong: number }[];
}

// ---------------------------------------------------------------------
// Kho (UC27, UC28)
// ---------------------------------------------------------------------
export interface MatHangTon {
  id: number;
  ma: string;
  ten: string;
  loai: LoaiMatHang;
  don_vi_tinh: string;
  nguong_canh_bao: number;
  gia_ban: number | null;
  dang_su_dung: boolean;
  ton_kho: number;
  duoi_nguong: boolean;
}

export interface GiaoDichKho {
  id: number;
  loai: LoaiGiaoDichKho;
  so_luong: number;
  ton_sau: number;
  don_gia: number | null;
  nha_cung_cap: string | null;
  ghi_chu: string | null;
  nhan_vien_ten: string | null;
  benh_nhan_ten: string | null;
  phieu_id: number | null;
  created_at: string;
}

export interface CanhBaoTonKho {
  id: number;
  mat_hang_id: number;
  ma: string;
  ten: string;
  loai: LoaiMatHang;
  don_vi_tinh: string;
  ton_kho: number;
  nguong: number;
  tao_luc: string;
}

// ---------------------------------------------------------------------
// Nhân viên, tài khoản, ghế (UC30)
// ---------------------------------------------------------------------
export interface NhanVien {
  id: number;
  ho_ten: string;
  vai_tro: VaiTro;
  so_dien_thoai: string | null;
  email: string | null;
  chuyen_mon: string | null;
  la_ban_thoi_gian: boolean;
  ngay_vao_lam: string | null;
  dang_lam_viec: boolean;
  tai_khoan: { ten_dang_nhap: string; bi_khoa: boolean; lan_dang_nhap_cuoi: string | null } | null;
}

export interface Ghe {
  id: number;
  ten: string;
  dang_hoat_dong: boolean;
  ghi_chu: string | null;
}
