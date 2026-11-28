"use client";

import {
  congNgay,
  dinhDangGio,
  dinhDangNgay,
  dinhDangThoiDiem,
  homNay,
  type KetQuaNhacLich,
  type LichHen,
  NHAN_KET_QUA_NHAC_LICH,
  NHAN_TRANG_THAI_SMS,
  type NhacLichDong,
  tenThu,
  type TinNhanSms,
  type TrangThaiNhaCungCapSms,
} from "@nhakhoa/shared";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { HopThoaiChiTietLich } from "@/components/chi-tiet-lich";
import { useThongBao } from "@/components/thong-bao";
import { DangTai, KhungLoi, Nhan, NhanTrangThai, Nut, Rong, TieuDeTrang } from "@/components/ui";
import { goiApi, useApi } from "@/lib/api";

type The = "goi" | "tin";

const MAU_KET_QUA: Record<KetQuaNhacLich, string> = {
  da_xac_nhan: "bg-emerald-50 text-emerald-800 ring-emerald-200",
  khong_nghe_may: "bg-amber-50 text-amber-800 ring-amber-300",
  xin_doi: "bg-sky-50 text-sky-800 ring-sky-200",
  xin_huy: "bg-rose-50 text-rose-700 ring-rose-200",
};

/** UC05/UC06 — lễ tân gọi nhắc lịch ngày mai, không nghe máy thì nhắn tin */
export function NhacLich() {
  const router = useRouter();
  const pathname = usePathname();
  const sp = useSearchParams();
  const ngay = sp.get("ngay") ?? congNgay(homNay(), 1);
  const the = (sp.get("the") as The | null) ?? "goi";
  const doi = (thamSo: Record<string, string>) => {
    const moi = new URLSearchParams(sp);
    for (const [k, v] of Object.entries(thamSo)) moi.set(k, v);
    router.replace(`${pathname}?${moi}`);
  };

  const ds = useApi<NhacLichDong[]>(`/nhac-lich?ngay=${ngay}`);
  const tin = useApi<TinNhanSms[]>("/sms", { refreshInterval: 30_000 });
  const chuaGoi = ds.data?.filter((d) => d.so_lan_goi === 0 && d.lich_hen.trang_thai === "da_dat").length ?? 0;

  return (
    <>
      <TieuDeTrang
        tieuDe="Nhắc lịch"
        phu="Gọi nhắc khách có hẹn; khách không nghe máy thì hệ thống soạn sẵn tin nhắn để nhắn"
        hanhDong={
          <div className="flex items-center gap-1">
            <Nut kieu="phu" nho onClick={() => doi({ ngay: congNgay(ngay, -1) })} aria-label="Ngày trước">
              ‹
            </Nut>
            <input
              type="date"
              className="o-nhap w-auto py-1"
              value={ngay}
              onChange={(e) => e.target.value && doi({ ngay: e.target.value })}
              aria-label="Ngày hẹn"
            />
            <Nut kieu="phu" nho onClick={() => doi({ ngay: congNgay(ngay, 1) })} aria-label="Ngày sau">
              ›
            </Nut>
          </div>
        }
      />

      <div role="tablist" className="mb-4 flex gap-1 overflow-x-auto border-b border-slate-200">
        {(
          [
            ["goi", `Gọi nhắc · ${tenThu(ngay)} ${dinhDangNgay(ngay)}`, chuaGoi],
            ["tin", "Tin cần nhắn", tin.data?.length ?? 0],
          ] as const
        ).map(([ma, nhan, so]) => (
          <button
            key={ma}
            role="tab"
            aria-selected={the === ma}
            onClick={() => doi({ the: ma })}
            className={`-mb-px flex shrink-0 items-center gap-1.5 border-b-2 px-3 py-2 text-sm font-medium ${
              the === ma ? "border-teal-700 text-teal-800" : "border-transparent text-slate-500 hover:text-slate-800"
            }`}
          >
            {nhan}
            {so > 0 && <span className="rounded-full bg-amber-100 px-1.5 text-xs text-amber-900">{so}</span>}
          </button>
        ))}
      </div>

      {the === "goi" ? (
        <DanhSachGoi ds={ds} capNhatTin={() => tin.mutate()} />
      ) : (
        <DanhSachTin tin={tin} capNhatGoi={() => ds.mutate()} />
      )}
    </>
  );
}

function DanhSachGoi({ ds, capNhatTin }: { ds: ReturnType<typeof useApi<NhacLichDong[]>>; capNhatTin: () => void }) {
  const tb = useThongBao();
  const [dangGhi, setDangGhi] = useState<string | null>(null);
  const [moLich, setMoLich] = useState<LichHen | null>(null);
  const [anDaXong, setAnDaXong] = useState(false);
  const { data, error, isLoading, mutate } = ds;

  if (error) return <KhungLoi loi={error} thuLai={() => mutate()} />;
  if (isLoading || !data) return <DangTai />;
  if (data.length === 0) return <div className="the"><Rong>Không có lịch hẹn nào cần nhắc trong ngày này.</Rong></div>;

  const ghi = async (d: NhacLichDong, ketQua: KetQuaNhacLich) => {
    setDangGhi(`${d.lich_hen.id}-${ketQua}`);
    try {
      const moi = await goiApi<NhacLichDong>("/nhac-lich", "POST", { lich_hen_id: d.lich_hen.id, ket_qua: ketQua });
      await mutate(
        data.map((x) => (x.lich_hen.id === moi.lich_hen.id ? moi : x)),
        { revalidate: false },
      );
      if (ketQua === "khong_nghe_may") {
        // Mỗi lịch hẹn chỉ nhắn một lần — gọi lại không nghe máy thì không soạn tin mới
        tb.thanhCong(
          moi.sms?.trang_thai === "cho_gui"
            ? "Đã ghi. Tin nhắn nhắc lịch đã soạn sẵn ở thẻ “Tin cần nhắn”"
            : `Đã ghi. Khách đã được nhắn tin trước đó (${NHAN_TRANG_THAI_SMS[moi.sms?.trang_thai ?? "da_gui"].toLowerCase()})`,
        );
        capNhatTin();
      } else if (ketQua === "xin_doi" || ketQua === "xin_huy") {
        setMoLich(moi.lich_hen);
      } else tb.thanhCong(`Đã xác nhận lịch của ${moi.lich_hen.benh_nhan_ten}`);
    } catch (e) {
      tb.loi(e);
    } finally {
      setDangGhi(null);
    }
  };

  const hienThi = anDaXong ? data.filter((d) => d.lich_hen.trang_thai === "da_dat" && d.ket_qua_cuoi !== "da_xac_nhan") : data;
  const daXacNhan = data.filter((d) => d.lich_hen.trang_thai === "da_xac_nhan").length;

  return (
    <>
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-sm text-slate-600">
        <span>
          {data.length} lịch · <b className="text-emerald-700">{daXacNhan}</b> đã xác nhận
        </span>
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={anDaXong} onChange={(e) => setAnDaXong(e.target.checked)} />
          Chỉ hiện lịch chưa xác nhận
        </label>
      </div>
      <ul className="flex flex-col gap-2">
        {hienThi.map((d) => {
          const lh = d.lich_hen;
          const conNhac = lh.trang_thai === "da_dat" || lh.trang_thai === "da_xac_nhan";
          return (
            <li key={lh.id} className="the flex flex-col gap-2 p-3 sm:flex-row sm:items-center">
              <div className="flex min-w-0 flex-1 gap-3">
                <div className="w-12 shrink-0 pt-0.5 text-sm font-semibold text-slate-900">{dinhDangGio(lh.gio_bat_dau)}</div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <button type="button" onClick={() => setMoLich(lh)} className="font-medium text-slate-900 hover:underline">
                      {lh.benh_nhan_ten}
                    </button>
                    <a href={`tel:${lh.so_dien_thoai}`} className="text-sm text-teal-800 hover:underline">
                      {lh.so_dien_thoai}
                    </a>
                    <NhanTrangThai trangThai={lh.trang_thai} />
                  </div>
                  <div className="text-sm text-slate-600">
                    BS {lh.bac_si_ten} · {lh.ghe_ten}
                    {lh.dich_vu_ten && ` · ${lh.dich_vu_ten}`}
                  </div>
                  {d.ket_qua_cuoi && (
                    <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
                      <Nhan mau={MAU_KET_QUA[d.ket_qua_cuoi]}>{NHAN_KET_QUA_NHAC_LICH[d.ket_qua_cuoi]}</Nhan>
                      {d.so_lan_goi > 1 && <span>gọi {d.so_lan_goi} lần ·</span>}
                      <span>
                        {d.nguoi_goi_cuoi} · {dinhDangThoiDiem(d.nhac_luc_cuoi)}
                      </span>
                      {d.sms && <span>· SMS: {NHAN_TRANG_THAI_SMS[d.sms.trang_thai]}</span>}
                    </div>
                  )}
                </div>
              </div>
              {conNhac && (
                <div className="flex flex-wrap gap-1.5 sm:justify-end">
                  {lh.trang_thai === "da_dat" && (
                    <Nut nho dangXuLy={dangGhi === `${lh.id}-da_xac_nhan`} onClick={() => ghi(d, "da_xac_nhan")}>
                      Xác nhận
                    </Nut>
                  )}
                  <Nut nho kieu="phu" dangXuLy={dangGhi === `${lh.id}-khong_nghe_may`} onClick={() => ghi(d, "khong_nghe_may")}>
                    Không nghe máy
                  </Nut>
                  <Nut nho kieu="phu" dangXuLy={dangGhi === `${lh.id}-xin_doi`} onClick={() => ghi(d, "xin_doi")}>
                    Xin đổi
                  </Nut>
                  <Nut nho kieu="phu" dangXuLy={dangGhi === `${lh.id}-xin_huy`} onClick={() => ghi(d, "xin_huy")}>
                    Xin hủy
                  </Nut>
                </div>
              )}
            </li>
          );
        })}
      </ul>
      <HopThoaiChiTietLich lich={moLich} dong={() => setMoLich(null)} capNhat={() => mutate()} />
    </>
  );
}

function DanhSachTin({ tin, capNhatGoi }: { tin: ReturnType<typeof useApi<TinNhanSms[]>>; capNhatGoi: () => void }) {
  const tb = useThongBao();
  const { data: ncc } = useApi<TrangThaiNhaCungCapSms>("/sms/nha-cung-cap", { revalidateOnFocus: false });
  const [dangLam, setDangLam] = useState<string | null>(null);
  const [loiNhap, setLoiNhap] = useState<{ id: number; loi: string } | null>(null);
  const { data, error, isLoading, mutate } = tin;

  if (error) return <KhungLoi loi={error} thuLai={() => mutate()} />;
  if (isLoading || !data) return <DangTai />;

  const lam = async (t: TinNhanSms, viec: string, fn: () => Promise<TinNhanSms>, thongBao: string) => {
    setDangLam(`${t.id}-${viec}`);
    try {
      await fn();
      tb.thanhCong(thongBao);
      setLoiNhap(null);
      await mutate();
      capNhatGoi();
    } catch (e) {
      tb.loi(e);
    } finally {
      setDangLam(null);
    }
  };

  const chep = async (t: TinNhanSms) => {
    try {
      await navigator.clipboard.writeText(t.noi_dung);
      tb.thanhCong("Đã chép nội dung tin nhắn");
    } catch {
      tb.loi(new Error("Trình duyệt không cho chép — hãy bôi đen và chép tay"));
    }
  };

  return (
    <>
      {!ncc?.nha_cung_cap && (
        <p className="mb-3 rounded-lg bg-slate-100 px-3 py-2 text-sm text-slate-700">
          Chưa tích hợp nhà cung cấp SMS: chép nội dung, nhắn bằng điện thoại phòng khám rồi bấm <b>Đã nhắn</b>.
        </p>
      )}
      {data.length === 0 ? (
        <div className="the">
          <Rong>Không có tin nào cần nhắn.</Rong>
        </div>
      ) : (
        <ul className="flex flex-col gap-2">
          {data.map((t) => (
            <li key={t.id} className="the flex flex-col gap-2 p-3">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
                <Link href={`/benh-nhan/${t.benh_nhan_id}`} className="font-medium text-slate-900 hover:underline">
                  {t.benh_nhan_ten}
                </Link>
                <a href={`sms:${t.so_dien_thoai}`} className="text-teal-800 hover:underline">
                  {t.so_dien_thoai}
                </a>
                <span className="text-slate-500">
                  hẹn {dinhDangGio(t.gio_bat_dau)} {dinhDangNgay(t.ngay)}
                </span>
                {t.trang_thai === "that_bai" && (
                  <Nhan mau="bg-rose-50 text-rose-700 ring-rose-200">
                    {NHAN_TRANG_THAI_SMS.that_bai}
                    {t.loi && `: ${t.loi}`}
                  </Nhan>
                )}
              </div>
              <p className="rounded-lg bg-slate-50 px-3 py-2 font-mono text-sm break-words text-slate-800 select-all">{t.noi_dung}</p>
              {loiNhap?.id === t.id ? (
                <form
                  className="flex flex-wrap gap-2"
                  onSubmit={(e) => {
                    e.preventDefault();
                    lam(t, "loi", () => goiApi(`/sms/${t.id}/that-bai`, "POST", { loi: loiNhap.loi }), "Đã ghi tin không gửi được");
                  }}
                >
                  <input
                    className="o-nhap min-w-48 flex-1"
                    value={loiNhap.loi}
                    onChange={(e) => setLoiNhap({ id: t.id, loi: e.target.value })}
                    placeholder="Lý do: số không liên lạc được, sai số…"
                    aria-label="Lý do không gửi được"
                    autoFocus
                  />
                  <Nut type="submit" nho kieu="nguy-hiem" disabled={!loiNhap.loi.trim()} dangXuLy={dangLam === `${t.id}-loi`}>
                    Ghi
                  </Nut>
                  <Nut nho kieu="phu" onClick={() => setLoiNhap(null)}>
                    Thôi
                  </Nut>
                </form>
              ) : (
                <div className="flex flex-wrap gap-1.5">
                  <Nut nho kieu="phu" onClick={() => chep(t)}>
                    Chép nội dung
                  </Nut>
                  {ncc?.nha_cung_cap && (
                    <Nut nho dangXuLy={dangLam === `${t.id}-gui`} onClick={() => lam(t, "gui", () => goiApi(`/sms/${t.id}/gui`, "POST"), "Đã gửi SMS")}>
                      Gửi qua {ncc.nha_cung_cap}
                    </Nut>
                  )}
                  <Nut
                    nho
                    dangXuLy={dangLam === `${t.id}-tay`}
                    onClick={() => lam(t, "tay", () => goiApi(`/sms/${t.id}/da-nhan-tay`, "POST"), "Đã đánh dấu đã nhắn")}
                  >
                    Đã nhắn
                  </Nut>
                  <Nut nho kieu="nhat" onClick={() => setLoiNhap({ id: t.id, loi: "" })}>
                    Không gửi được
                  </Nut>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
