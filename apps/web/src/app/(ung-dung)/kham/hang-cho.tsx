"use client";

import { dinhDangGio, dinhDangNgay, homNay, type LichHen, type LichNgay, type PhieuChiTiet, tenThu } from "@nhakhoa/shared";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useNguoiDung } from "@/components/khung-ung-dung";
import { useThongBao } from "@/components/thong-bao";
import { DangTai, KhungLoi, NhanTrangThai, Nut, Rong, TieuDeTrang } from "@/components/ui";
import { goiApi, useApi } from "@/lib/api";

/** Màn hình chính của bác sĩ: khách đã đến chờ khám + lịch hôm nay */
export function HangChoKham() {
  const nd = useNguoiDung();
  const router = useRouter();
  const tb = useThongBao();
  const ngay = homNay();
  const [dangMo, setDangMo] = useState<number | null>(null);

  const hangCho = useApi<LichHen[]>(`/kham/hang-cho?ngay=${ngay}`, { refreshInterval: 20_000 });
  const lichNgay = useApi<LichNgay>(`/lich-hen?ngay=${ngay}`, { refreshInterval: 60_000 });

  const cuaToi = (lichNgay.data?.lich ?? []).filter(
    (l) => (nd.vai_tro !== "bac_si" || l.bac_si_id === nd.id) && ["da_dat", "da_xac_nhan"].includes(l.trang_thai),
  );
  const choKham = (hangCho.data ?? []).filter((l) => !l.phieu_hoan_tat);
  const daXong = (hangCho.data ?? []).filter((l) => l.phieu_hoan_tat);

  const batDau = async (lh: LichHen) => {
    setDangMo(lh.id);
    try {
      const p = lh.phieu_id ? { id: lh.phieu_id } : await goiApi<PhieuChiTiet>("/phieu", "POST", { lich_hen_id: lh.id });
      router.push(`/kham/${p.id}`);
    } catch (e) {
      tb.loi(e);
      setDangMo(null);
    }
  };

  return (
    <>
      <TieuDeTrang
        tieuDe="Khám bệnh"
        phu={`${tenThu(ngay)}, ${dinhDangNgay(ngay)}${nd.vai_tro === "quan_ly" ? " — tất cả bác sĩ" : ""}`}
      />
      <div className="grid gap-5 lg:grid-cols-[1.4fr_1fr]">
        <section className="min-w-0">
          <h2 className="mb-2 text-sm font-semibold text-slate-700">Đang chờ / đang khám ({choKham.length})</h2>
          {hangCho.error ? (
            <KhungLoi loi={hangCho.error} thuLai={() => hangCho.mutate()} />
          ) : !hangCho.data ? (
            <DangTai />
          ) : choKham.length === 0 ? (
            <div className="the">
              <Rong>Chưa có khách nào được lễ tân tiếp đón.</Rong>
            </div>
          ) : (
            <ul className="flex flex-col gap-2">
              {choKham.map((l) => (
                <li key={l.id} className="the flex flex-wrap items-center gap-3 p-3">
                  <div className="w-14 text-center">
                    <div className="text-base font-semibold text-slate-900">{dinhDangGio(l.gio_bat_dau)}</div>
                    <div className="text-xs text-slate-500">{l.ghe_ten}</div>
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="font-medium text-slate-900">
                      {l.benh_nhan_ten} <span className="font-normal text-slate-500">({l.nam_sinh})</span>
                    </div>
                    <div className="text-sm text-slate-600">
                      {l.dich_vu_ten ?? "Khám"}
                      {nd.vai_tro !== "bac_si" && ` · ${l.bac_si_ten}`}
                      {l.noi_dung && ` · ${l.noi_dung}`}
                    </div>
                  </div>
                  <Nut onClick={() => batDau(l)} dangXuLy={dangMo === l.id}>
                    {l.phieu_id ? "Tiếp tục khám" : "Bắt đầu khám"}
                  </Nut>
                </li>
              ))}
            </ul>
          )}

          {daXong.length > 0 && (
            <>
              <h2 className="mt-5 mb-2 text-sm font-semibold text-slate-700">Đã khám xong hôm nay ({daXong.length})</h2>
              <ul className="the divide-y divide-slate-100">
                {daXong.map((l) => (
                  <li key={l.id}>
                    <Link href={`/kham/${l.phieu_id}`} className="flex items-center gap-3 px-3 py-2 text-sm hover:bg-slate-50">
                      <span className="w-12 text-slate-500">{dinhDangGio(l.gio_bat_dau)}</span>
                      <span className="flex-1">{l.benh_nhan_ten}</span>
                      <span className="text-slate-500">{l.dich_vu_ten}</span>
                      <span aria-hidden className="text-slate-400">›</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>

        <section className="min-w-0">
          <h2 className="mb-2 text-sm font-semibold text-slate-700">Lịch hẹn chưa đến ({cuaToi.length})</h2>
          {!lichNgay.data ? (
            <DangTai />
          ) : cuaToi.length === 0 ? (
            <div className="the">
              <Rong>Không còn lịch hẹn nào hôm nay.</Rong>
            </div>
          ) : (
            <ul className="the divide-y divide-slate-100">
              {cuaToi.map((l) => (
                <li key={l.id} className="flex items-center gap-3 px-3 py-2 text-sm">
                  <span className="w-12 font-medium text-slate-700">{dinhDangGio(l.gio_bat_dau)}</span>
                  <span className="min-w-0 flex-1 truncate">
                    {l.benh_nhan_ten}
                    <span className="text-slate-500"> · {l.dich_vu_ten ?? "Khám"}</span>
                  </span>
                  <NhanTrangThai trangThai={l.trang_thai} />
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </>
  );
}
