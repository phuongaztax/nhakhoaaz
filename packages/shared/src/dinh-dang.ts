// Định dạng hiển thị theo kiểu Việt Nam

const boDinhDangTien = new Intl.NumberFormat('vi-VN');

/** 1234000 → "1.234.000 đ" */
export function dinhDangTien(n: number | null | undefined): string {
  if (n === null || n === undefined || Number.isNaN(n)) return '—';
  return `${boDinhDangTien.format(n)} đ`;
}

/** '2026-11-28' → '28/11/2026' */
export function dinhDangNgay(ngay: string | null | undefined): string {
  if (!ngay) return '—';
  const [y, m, d] = ngay.slice(0, 10).split('-');
  return `${d}/${m}/${y}`;
}

/** '08:30:00' → '08:30' */
export function dinhDangGio(gio: string | null | undefined): string {
  return gio ? gio.slice(0, 5) : '—';
}

/** ISO timestamptz → '28/11/2026 14:05' theo giờ Việt Nam */
export function dinhDangThoiDiem(iso: string | null | undefined): string {
  if (!iso) return '—';
  return new Intl.DateTimeFormat('vi-VN', {
    timeZone: 'Asia/Ho_Chi_Minh',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(iso));
}

/** Ngày hôm nay theo giờ Việt Nam, dạng YYYY-MM-DD */
export function homNay(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date());
}

/** Cộng/trừ ngày trên chuỗi YYYY-MM-DD */
export function congNgay(ngay: string, soNgay: number): string {
  const d = new Date(`${ngay}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + soNgay);
  return d.toISOString().slice(0, 10);
}

const THU = ['Chủ nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'];
export function tenThu(ngay: string): string {
  return THU[new Date(`${ngay}T00:00:00Z`).getUTCDay()];
}

/** Thứ Hai của tuần chứa ngày (YYYY-MM-DD) */
export function dauTuan(ngay: string): string {
  const thu = new Date(`${ngay}T00:00:00Z`).getUTCDay();
  return congNgay(ngay, thu === 0 ? -6 : 1 - thu);
}

/** 12.5 → "12,5"; số lượng kho/thuốc có thể lẻ */
export function dinhDangSo(n: number | null | undefined): string {
  if (n === null || n === undefined || Number.isNaN(n)) return '—';
  return new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 2 }).format(n);
}

/** ISO timestamptz → 'HH:MM' theo giờ Việt Nam */
export function gioCuaThoiDiem(iso: string | null | undefined): string {
  if (!iso) return '—';
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Ho_Chi_Minh',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(new Date(iso));
}
