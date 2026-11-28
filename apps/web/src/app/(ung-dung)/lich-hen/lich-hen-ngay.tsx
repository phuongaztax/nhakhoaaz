"use client";

import {
  congNgay,
  dinhDangGio,
  dinhDangNgay,
  homNay,
  type LichHen,
  type LichNgay,
  NHAN_TRANG_THAI_LICH_HEN,
  tenThu,
  TRANG_THAI_LICH_HEN,
} from "@nhakhoa/shared";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import { HopThoaiChiTietLich } from "@/components/chi-tiet-lich";
import { HopThoaiDatLich } from "@/components/dat-lich";
import { coQuyen, useNguoiDung } from "@/components/khung-ung-dung";
import { DangTai, KhungLoi, NhanTrangThai, Nut, Rong, TieuDeTrang } from "@/components/ui";
import { useApi } from "@/lib/api";

const VIEN_TRANG_THAI: Record<string, string> = {
  da_dat: "border-l-sky-400",
  da_xac_nhan: "border-l-indigo-500",
  da_den: "border-l-amber-500 bg-amber-50/60",
  da_kham: "border-l-emerald-500 bg-emerald-50/50",
  khong_den: "border-l-slate-400 bg-slate-50 opacity-70",
  da_huy: "border-l-rose-400 opacity-60",
};

function cacKhung(mo: string, dong: string) {
  const ds: string[] = [];
  const [h0, m0] = mo.split(":").map(Number);
  const [h1, m1] = dong.split(":").map(Number);
  for (let t = h0 * 60 + m0; t + 30 <= h1 * 60 + m1; t += 30) {
    ds.push(`${String(Math.floor(t / 60)).padStart(2, "0")}:${String(t % 60).padStart(2, "0")}`);
  }
  return ds;
}

function TheLich({ lh, mo }: { lh: LichHen; mo: () => void }) {
  return (
    <button
      type="button"
      onClick={mo}
      className={`w-full rounded-md border border-l-4 border-slate-200 bg-white px-2 py-1.5 text-left text-xs shadow-xs hover:border-teal-400 hover:shadow-sm ${VIEN_TRANG_THAI[lh.trang_thai]}`}
    >
      <div className="truncate text-sm font-medium text-slate-900">{lh.benh_nhan_ten}</div>
      <div className="truncate text-slate-600">{lh.dich_vu_ten ?? "Khám"}</div>
      <div className="mt-0.5 flex items-center justify-between gap-1">
        <span className="truncate text-slate-500">{lh.bac_si_ten}</span>
        {lh.trang_thai !== "da_dat" && (
          <span className="shrink-0 text-[10px] font-medium uppercase text-slate-500">
            {NHAN_TRANG_THAI_LICH_HEN[lh.trang_thai]}
          </span>
        )}
      </div>
    </button>
  );
}

export function LichHenNgay() {
  const nd = useNguoiDung();
  const router = useRouter();
  const pathname = usePathname();
  const ngay = useSearchParams().get("ngay") ?? homNay();
  const [hienHuy, setHienHuy] = useState(false);
  const [datLich, setDatLich] = useState(false);
  const [dangXemId, setDangXemId] = useState<number | null>(null);

  const { data, error, isLoading, mutate } = useApi<LichNgay>(`/lich-hen?ngay=${ngay}`, { refreshInterval: 30_000 });
  const doiNgay = (n: string) => router.replace(`${pathname}?ngay=${n}`);

  const conHieuLuc = useMemo(() => data?.lich.filter((l) => l.trang_thai !== "da_huy") ?? [], [data]);
  const daHuy = useMemo(() => data?.lich.filter((l) => l.trang_thai === "da_huy") ?? [], [data]);
  const dem = useMemo(() => {
    const d: Record<string, number> = {};
    data?.lich.forEach((l) => (d[l.trang_thai] = (d[l.trang_thai] ?? 0) + 1));
    return d;
  }, [data]);
  const dangXem = data?.lich.find((l) => l.id === dangXemId) ?? null;
  const khung = data?.gio_mo && data.gio_dong ? cacKhung(data.gio_mo, data.gio_dong) : [];
  const tongKhung = khung.length * (data?.ghe.length ?? 0);

  return (
    <>
      <TieuDeTrang
        tieuDe="Lịch hẹn"
        phu={`${tenThu(ngay)}, ${dinhDangNgay(ngay)}${ngay === homNay() ? " — hôm nay" : ""}`}
        hanhDong={
          coQuyen(nd, "le_tan") && (
            <Nut onClick={() => setDatLich(true)}>+ Đặt lịch</Nut>
          )
        }
      />

      <div className="mb-4 flex flex-wrap items-center gap-2 print:hidden">
        <div className="flex items-center gap-1">
          <Nut kieu="phu" onClick={() => doiNgay(congNgay(ngay, -1))} aria-label="Ngày trước">
            ‹
          </Nut>
          <input
            type="date"
            className="o-nhap w-auto"
            value={ngay}
            onChange={(e) => e.target.value && doiNgay(e.target.value)}
            aria-label="Chọn ngày"
          />
          <Nut kieu="phu" onClick={() => doiNgay(congNgay(ngay, 1))} aria-label="Ngày sau">
            ›
          </Nut>
        </div>
        {ngay !== homNay() && (
          <Nut kieu="nhat" onClick={() => doiNgay(homNay())}>
            Hôm nay
          </Nut>
        )}
        <label className="ml-auto flex items-center gap-2 text-sm text-slate-600">
          <input type="checkbox" checked={hienHuy} onChange={(e) => setHienHuy(e.target.checked)} className="accent-teal-700" />
          Hiện lịch đã hủy ({daHuy.length})
        </label>
      </div>

      {error ? (
        <KhungLoi loi={error} thuLai={() => mutate()} />
      ) : isLoading || !data ? (
        <DangTai />
      ) : data.ngay_nghi ? (
        <Rong>Phòng khám nghỉ: {data.ngay_nghi}</Rong>
      ) : !data.gio_mo ? (
        <Rong>Không có giờ mở cửa cho ngày này.</Rong>
      ) : (
        <>
          <div className="mb-4 grid gap-3 lg:grid-cols-[1fr_auto]">
            <div className="flex flex-wrap gap-2 text-sm">
              <span className="rounded-lg bg-white px-3 py-1.5 ring-1 ring-slate-200">
                <b>{conHieuLuc.length}</b>/{tongKhung} khung đã đặt
              </span>
              {TRANG_THAI_LICH_HEN.filter((t) => dem[t]).map((t) => (
                <span key={t} className="flex items-center gap-1.5">
                  <NhanTrangThai trangThai={t} />
                  <b className="text-slate-700">{dem[t]}</b>
                </span>
              ))}
            </div>
            <div className="text-sm text-slate-600">
              <span className="font-medium">Bác sĩ trực:</span>{" "}
              {data.bac_si_truc.length
                ? data.bac_si_truc.map((b) => `${b.ho_ten} (${dinhDangGio(b.gio_bat_dau)}–${dinhDangGio(b.gio_ket_thuc)})`).join(", ")
                : "không có"}
            </div>
          </div>

          {/* Màn hình rộng: lưới khung giờ × ghế */}
          <div className="the hidden overflow-x-auto md:block">
            <table className="w-full table-fixed border-collapse text-sm">
              <thead>
                <tr>
                  <th className="w-20 border-b border-slate-200 bg-slate-50 px-2 py-2 text-left text-xs font-semibold text-slate-500">Giờ</th>
                  {data.ghe.map((g) => (
                    <th key={g.id} className="border-b border-l border-slate-200 bg-slate-50 px-2 py-2 text-left text-xs font-semibold text-slate-500">
                      {g.ten}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {khung.map((gio) => (
                  <tr key={gio} className="align-top">
                    <td className="border-b border-slate-100 px-2 py-1.5 text-xs font-medium text-slate-500">{gio}</td>
                    {data.ghe.map((g) => {
                      const o = data.lich.filter(
                        (l) => l.ghe_id === g.id && l.gio_bat_dau.startsWith(gio) && (hienHuy || l.trang_thai !== "da_huy"),
                      );
                      return (
                        <td key={g.id} className="border-b border-l border-slate-100 p-1">
                          <div className="flex flex-col gap-1">
                            {o.map((lh) => (
                              <TheLich key={lh.id} lh={lh} mo={() => setDangXemId(lh.id)} />
                            ))}
                          </div>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Điện thoại: danh sách theo giờ */}
          <div className="flex flex-col gap-2 md:hidden">
            {(hienHuy ? data.lich : conHieuLuc).length === 0 ? (
              <Rong>Chưa có lịch hẹn nào.</Rong>
            ) : (
              (hienHuy ? data.lich : conHieuLuc).map((lh) => (
                <div key={lh.id} className="flex gap-3">
                  <div className="w-12 shrink-0 pt-1.5 text-xs font-medium text-slate-500">
                    {dinhDangGio(lh.gio_bat_dau)}
                    <div className="text-[10px] text-slate-400">{lh.ghe_ten}</div>
                  </div>
                  <div className="flex-1">
                    <TheLich lh={lh} mo={() => setDangXemId(lh.id)} />
                  </div>
                </div>
              ))
            )}
          </div>
        </>
      )}

      {datLich && (
        <HopThoaiDatLich mo dong={() => setDatLich(false)} ngayMacDinh={ngay >= homNay() ? ngay : homNay()} xong={() => mutate()} />
      )}
      <HopThoaiChiTietLich lich={dangXem} dong={() => setDangXemId(null)} capNhat={() => mutate()} />
    </>
  );
}
