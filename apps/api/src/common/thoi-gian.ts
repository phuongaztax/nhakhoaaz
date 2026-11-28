// Thời gian theo giờ Việt Nam (phòng khám chỉ có một múi giờ)
const TZ = 'Asia/Ho_Chi_Minh';

/** 'YYYY-MM-DD' của hôm nay (giờ VN) */
export function homNayVN(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(new Date());
}

/** Hôm nay ± n ngày (giờ VN), dạng 'YYYY-MM-DD' */
export function congNgayVN(n: number): string {
  const d = new Date(`${homNayVN()}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** 'HH:MM' hiện tại (giờ VN) */
export function gioHienTaiVN(): string {
  return new Intl.DateTimeFormat('en-GB', { timeZone: TZ, hour: '2-digit', minute: '2-digit', hour12: false })
    .format(new Date())
    .replace(/^24/, '00');
}

/** '08:30' + 30 → '09:00' */
export function congPhut(gio: string, phut: number): string {
  const [h, m] = gio.split(':').map(Number);
  const t = h * 60 + m + phut;
  return `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`;
}

/** Khung [ngay gio, +30') đã trôi qua hết chưa */
export function khungDaQua(ngay: string, gio: string): boolean {
  const hom = homNayVN();
  if (ngay !== hom) return ngay < hom;
  return congPhut(gio.slice(0, 5), 30) <= gioHienTaiVN();
}

/** Ngày đầu/cuối của tháng 'YYYY-MM' */
export function khoangThang(thang: string): { dau: string; cuoi: string } {
  const [y, m] = thang.split('-').map(Number);
  const cuoi = new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10);
  return { dau: `${thang}-01`, cuoi };
}
