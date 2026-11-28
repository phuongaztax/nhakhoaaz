"use client";

import { type BenhNhan, type BenhNhanTimKiem, dinhDangNgay, dinhDangSo, type ThongKeSoHoa } from "@nhakhoa/shared";
import Link from "next/link";
import { useState } from "react";
import { AnhScan } from "@/components/anh-scan";
import { DongBenhNhan, FormBenhNhan, useTuKhoaTre } from "@/components/benh-nhan";
import { DangTai, KhungLoi, Nhan, Nut, Rong, TieuDeTrang } from "@/components/ui";
import { useApi } from "@/lib/api";

/** UC10 — số hóa dần 4.100 hồ sơ giấy (GĐ-15) */
export function SoHoaHoSo() {
  const { data: tk, error, mutate } = useApi<ThongKeSoHoa>("/benh-nhan/so-hoa/thong-ke");
  const [sdt, setSdt] = useState("");
  const [vuaLuu, setVuaLuu] = useState<BenhNhan | null>(null);
  const [lanForm, setLanForm] = useState(0);
  const q = useTuKhoaTre(sdt.replace(/[\s.-]/g, ""));
  const { data: trung } = useApi<BenhNhanTimKiem[]>(/^\+?\d{9,}$/.test(q) ? `/benh-nhan?q=${q}` : null);

  const pct = tk ? Math.min(100, (tk.da_so_hoa / tk.muc_tieu) * 100) : 0;

  return (
    <>
      <TieuDeTrang
        tieuDe="Số hóa hồ sơ giấy"
        phu="Nhập dần hồ sơ giấy cũ: bắt buộc họ tên, số điện thoại, năm sinh và ngày khám cuối; ảnh scan là tùy chọn"
        hanhDong={
          <Link href="/benh-nhan" className="text-sm text-teal-800 hover:underline">
            ← Bệnh nhân
          </Link>
        }
      />

      {error ? (
        <KhungLoi loi={error} thuLai={() => mutate()} />
      ) : (
        tk && (
          <section className="the mb-4 p-4" aria-label="Tiến độ số hóa">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <div>
                <span className="text-2xl font-semibold text-slate-900">{dinhDangSo(tk.da_so_hoa)}</span>
                <span className="text-sm text-slate-500"> / {dinhDangSo(tk.muc_tieu)} hồ sơ</span>
              </div>
              <div className="text-sm text-slate-600">
                Hôm nay: <b>{tk.hom_nay}</b> · còn {dinhDangSo(Math.max(0, tk.muc_tieu - tk.da_so_hoa))}
              </div>
            </div>
            <div
              className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100"
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={tk.muc_tieu}
              aria-valuenow={tk.da_so_hoa}
            >
              <div className="h-full rounded-full bg-teal-700" style={{ width: `${pct}%` }} />
            </div>
          </section>
        )
      )}

      <div className="grid gap-4 lg:grid-cols-5">
        <section className="the p-4 lg:col-span-3">
          {vuaLuu ? (
            <div className="flex flex-col gap-3">
              <div role="status" className="rounded-lg bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
                Đã lưu hồ sơ <b>{vuaLuu.ma_benh_nhan}</b> — {vuaLuu.ho_ten} ({vuaLuu.nam_sinh}).
              </div>
              <div className="text-sm text-slate-700">
                Ảnh scan phiếu giấy (tùy chọn):
                <AnhScan benhNhan={vuaLuu} capNhat={() => setVuaLuu({ ...vuaLuu, co_anh_scan: true })} />
              </div>
              <div className="flex flex-wrap gap-2">
                <Nut
                  onClick={() => {
                    setVuaLuu(null);
                    setSdt("");
                    setLanForm((n) => n + 1);
                  }}
                >
                  Nhập hồ sơ tiếp theo
                </Nut>
                <Link href={`/benh-nhan/${vuaLuu.id}`} className="self-center text-sm text-teal-800 hover:underline">
                  Mở hồ sơ
                </Link>
              </div>
            </div>
          ) : (
            <>
              <label className="mb-1 block text-sm font-medium text-slate-700" htmlFor="sdt-kiem-tra">
                Kiểm tra trùng trước khi nhập
              </label>
              <input
                id="sdt-kiem-tra"
                className="o-nhap mb-2"
                inputMode="tel"
                value={sdt}
                onChange={(e) => setSdt(e.target.value)}
                placeholder="Số điện thoại trên phiếu giấy"
                autoFocus
              />
              {trung && trung.length > 0 && (
                <div className="mb-3 rounded-lg border border-amber-200 bg-amber-50 p-2">
                  <p className="px-1 pb-1 text-sm text-amber-900">
                    Số này đã có {trung.length} người trên hệ thống — kiểm tra tên + năm sinh, nếu đúng người thì mở hồ sơ để cập nhật thay vì tạo mới:
                  </p>
                  <ul className="flex flex-col gap-1">
                    {trung.map((bn) => (
                      <li key={bn.id}>
                        <DongBenhNhan bn={bn} />
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              <FormBenhNhan
                key={`${lanForm}-${q}`}
                soHoa
                goiYTim={/^\+?\d{9,}$/.test(q) ? q : undefined}
                xong={(bn) => {
                  setVuaLuu(bn);
                  mutate();
                }}
                huy={() => {
                  setSdt("");
                  setLanForm((n) => n + 1);
                }}
              />
            </>
          )}
        </section>

        <section className="the overflow-hidden lg:col-span-2" aria-label="Hồ sơ vừa số hóa">
          <h2 className="border-b border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700">Vừa số hóa</h2>
          {!tk ? (
            <DangTai />
          ) : tk.gan_day.length === 0 ? (
            <Rong>Chưa có hồ sơ nào.</Rong>
          ) : (
            <ul className="divide-y divide-slate-100">
              {tk.gan_day.map((bn) => (
                <li key={bn.id} className="flex items-center gap-2 px-4 py-2 text-sm">
                  <Link href={`/benh-nhan/${bn.id}`} className="min-w-0 flex-1 truncate hover:underline">
                    <span className="font-medium text-slate-900">{bn.ho_ten}</span>{" "}
                    <span className="text-slate-500">
                      {bn.nam_sinh} · {bn.so_dien_thoai}
                    </span>
                  </Link>
                  <span className="shrink-0 text-xs text-slate-500">khám cuối {dinhDangNgay(bn.ngay_kham_cuoi_ho_so_giay)}</span>
                  {bn.co_anh_scan && <Nhan>scan</Nhan>}
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </>
  );
}
