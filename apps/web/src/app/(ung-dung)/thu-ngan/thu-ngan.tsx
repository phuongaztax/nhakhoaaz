"use client";

import {
  dinhDangNgay,
  dinhDangThoiDiem,
  dinhDangTien,
  type HoaDonChiTiet,
  type HoaDonTomTat,
  type PhieuChoLapHoaDon,
} from "@nhakhoa/shared";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { useTuKhoaTre } from "@/components/benh-nhan";
import { useThongBao } from "@/components/thong-bao";
import { DangTai, KhungLoi, Nhan, Nut, Rong, TieuDeTrang } from "@/components/ui";
import { goiApi, useApi } from "@/lib/api";
import { DoiSoat } from "./doi-soat";

type The = "cho-lap" | "con-no" | "tra-cuu" | "doi-soat";

export function ThuNgan() {
  const router = useRouter();
  const pathname = usePathname();
  const the = (useSearchParams().get("the") as The | null) ?? "cho-lap";
  const doiThe = (t: The) => router.replace(`${pathname}?the=${t}`);

  const cacThe: { ma: The; nhan: string }[] = [
    { ma: "cho-lap", nhan: "Chờ lập hóa đơn" },
    { ma: "con-no", nhan: "Còn nợ" },
    { ma: "tra-cuu", nhan: "Tra cứu hóa đơn" },
    { ma: "doi-soat", nhan: "Đối soát cuối ngày" },
  ];

  return (
    <>
      <TieuDeTrang tieuDe="Thu ngân" phu="Lập hóa đơn từ phiếu điều trị, giảm giá, thu tiền, công nợ và đối soát két cuối ngày" />
      <div role="tablist" className="mb-4 flex gap-1 overflow-x-auto border-b border-slate-200">
        {cacThe.map((t) => (
          <button
            key={t.ma}
            role="tab"
            aria-selected={the === t.ma}
            onClick={() => doiThe(t.ma)}
            className={`-mb-px shrink-0 border-b-2 px-3 py-2 text-sm font-medium ${
              the === t.ma ? "border-teal-700 text-teal-800" : "border-transparent text-slate-500 hover:text-slate-800"
            }`}
          >
            {t.nhan}
          </button>
        ))}
      </div>
      {the === "cho-lap" && <ChoLap />}
      {the === "con-no" && <DanhSachHoaDon duongDan="/hoa-don?con_no=1" rong="Không có hóa đơn nào còn nợ." />}
      {the === "tra-cuu" && <TraCuu />}
      {the === "doi-soat" && <DoiSoat />}
    </>
  );
}

function ChoLap() {
  const router = useRouter();
  const tb = useThongBao();
  const [dangLap, setDangLap] = useState<number | null>(null);
  const { data, error, isLoading, mutate } = useApi<PhieuChoLapHoaDon[]>("/hoa-don/cho-lap", { refreshInterval: 20_000 });

  const lap = async (phieuId: number) => {
    setDangLap(phieuId);
    try {
      const hd = await goiApi<HoaDonChiTiet>("/hoa-don", "POST", { phieu_dieu_tri_id: phieuId });
      router.push(`/hoa-don/${hd.id}`);
    } catch (e) {
      tb.loi(e);
      setDangLap(null);
      mutate();
    }
  };

  if (error) return <KhungLoi loi={error} thuLai={() => mutate()} />;
  if (isLoading || !data) return <DangTai />;
  if (data.length === 0) return <div className="the"><Rong>Không có phiếu nào chờ lập hóa đơn. Phiếu xuất hiện ở đây khi bác sĩ bấm “Hoàn tất phiếu”.</Rong></div>;

  return (
    <ul className="flex flex-col gap-2">
      {data.map((p) => (
        <li key={p.phieu_id} className="the flex flex-wrap items-center gap-3 p-3">
          <div className="min-w-0 flex-1">
            <div className="font-medium text-slate-900">
              {p.benh_nhan_ten} <span className="font-normal text-slate-500">· {p.ma_benh_nhan}</span>
            </div>
            <div className="text-sm text-slate-600">
              {dinhDangThoiDiem(p.thoi_gian_kham)} · BS {p.bac_si_ten} · {p.so_dong} dịch vụ
              {p.so_thuoc > 0 && `, ${p.so_thuoc} thuốc`}
            </div>
          </div>
          <Link href={`/kham/${p.phieu_id}`} className="text-sm text-teal-800 hover:underline">
            Xem phiếu
          </Link>
          <Nut onClick={() => lap(p.phieu_id)} dangXuLy={dangLap === p.phieu_id}>
            Lập hóa đơn
          </Nut>
        </li>
      ))}
    </ul>
  );
}

function TraCuu() {
  const [tuKhoa, setTuKhoa] = useState("");
  const q = useTuKhoaTre(tuKhoa.trim());
  return (
    <div className="flex flex-col gap-3">
      <input
        className="o-nhap"
        value={tuKhoa}
        onChange={(e) => setTuKhoa(e.target.value)}
        placeholder="Mã hóa đơn (HD…), mã BN, số điện thoại hoặc tên"
        aria-label="Tra cứu hóa đơn"
        autoFocus
      />
      {q.length >= 2 ? (
        <DanhSachHoaDon duongDan={`/hoa-don?q=${encodeURIComponent(q)}`} rong="Không tìm thấy hóa đơn." />
      ) : (
        <DanhSachHoaDon duongDan="/hoa-don" rong="Chưa có hóa đơn." tieuDe="Hóa đơn gần đây" />
      )}
    </div>
  );
}

function DanhSachHoaDon({ duongDan, rong, tieuDe }: { duongDan: string; rong: string; tieuDe?: string }) {
  const { data, error, isLoading, mutate } = useApi<HoaDonTomTat[]>(duongDan);
  if (error) return <KhungLoi loi={error} thuLai={() => mutate()} />;
  if (isLoading || !data) return <DangTai />;
  if (data.length === 0) return <div className="the"><Rong>{rong}</Rong></div>;
  const tongNo = data.reduce((s, h) => s + (h.trang_thai === "hieu_luc" ? h.con_no : 0), 0);

  return (
    <div className="the overflow-x-auto">
      <div className="flex items-center justify-between border-b border-slate-200 px-3 py-2 text-sm">
        <span className="font-medium text-slate-700">{tieuDe ?? `${data.length} hóa đơn`}</span>
        {tongNo > 0 && <span className="text-amber-800">Tổng còn nợ: <b>{dinhDangTien(tongNo)}</b></span>}
      </div>
      <table className="bang">
        <thead>
          <tr>
            <th>Hóa đơn</th>
            <th>Bệnh nhân</th>
            <th>Ngày lập</th>
            <th className="text-right">Tổng</th>
            <th className="text-right">Còn nợ</th>
          </tr>
        </thead>
        <tbody>
          {data.map((h) => (
            <tr key={h.id} className="hover:bg-slate-50">
              <td>
                <Link href={`/hoa-don/${h.id}`} className="font-medium text-teal-800 hover:underline">
                  {h.ma_hoa_don}
                </Link>
                {h.loai === "lieu_trinh" && <span className="ml-1 text-xs text-slate-500">liệu trình</span>}
                {h.trang_thai === "da_huy" && <Nhan mau="ml-1 bg-rose-50 text-rose-700 ring-rose-200">Đã hủy</Nhan>}
              </td>
              <td>
                <Link href={`/benh-nhan/${h.benh_nhan_id}`} className="hover:underline">
                  {h.benh_nhan_ten}
                </Link>
                <div className="text-xs text-slate-500">{h.ma_benh_nhan}</div>
              </td>
              <td className="whitespace-nowrap">{dinhDangNgay(h.ngay_lap)}</td>
              <td className="text-right whitespace-nowrap">{dinhDangTien(h.tong_tien)}</td>
              <td className={`text-right whitespace-nowrap ${h.con_no > 0 ? "font-medium text-amber-700" : "text-slate-500"}`}>
                {dinhDangTien(h.con_no)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
