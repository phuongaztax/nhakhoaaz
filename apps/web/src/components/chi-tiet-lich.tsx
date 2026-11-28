"use client";

import {
  BEN_HUY,
  type BenHuy,
  dinhDangGio,
  dinhDangNgay,
  type HoaDonChiTiet,
  homNay,
  type LichHen,
  NHAN_BEN_HUY,
  type PhieuChiTiet,
  tenThu,
} from "@nhakhoa/shared";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { goiApi } from "@/lib/api";
import { useDanhMuc } from "@/lib/danh-muc";
import { HopThoaiDatLich } from "./dat-lich";
import { coQuyen, useNguoiDung } from "./khung-ung-dung";
import { useThongBao } from "./thong-bao";
import { HopThoai, NhanTrangThai, Nut, Truong } from "./ui";

const DANG_CHO = ["da_dat", "da_xac_nhan"];

function daToiGio(lh: LichHen) {
  const bayGio = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Ho_Chi_Minh", hour: "2-digit", minute: "2-digit" }).format(new Date());
  return lh.ngay < homNay() || (lh.ngay === homNay() && lh.gio_bat_dau.slice(0, 5) <= bayGio);
}

/** Chi tiết một lịch hẹn + các thao tác theo vai trò & trạng thái */
export function HopThoaiChiTietLich({
  lich,
  dong,
  capNhat,
}: {
  lich: LichHen | null;
  dong: () => void;
  capNhat: () => void;
}) {
  const nd = useNguoiDung();
  const tb = useThongBao();
  const router = useRouter();
  const { data: dm } = useDanhMuc();
  const [dangLam, setDangLam] = useState<string | null>(null);
  const [cheDo, setCheDo] = useState<"xem" | "huy" | "doi">("xem");
  const [benHuy, setBenHuy] = useState<BenHuy>("benh_nhan");
  const [lyDoId, setLyDoId] = useState("");
  const [ghiChu, setGhiChu] = useState("");

  const dongHet = () => {
    setCheDo("xem");
    setLyDoId("");
    setGhiChu("");
    dong();
  };

  const lam = async (ten: string, fn: () => Promise<void>) => {
    setDangLam(ten);
    try {
      await fn();
    } catch (e) {
      tb.loi(e);
    } finally {
      setDangLam(null);
    }
  };

  if (!lich) return <HopThoai mo={false} dong={dongHet} tieuDe="">{null}</HopThoai>;

  if (cheDo === "doi") {
    return (
      <HopThoaiDatLich
        mo
        lichDoi={lich}
        dong={dongHet}
        xong={() => capNhat()}
      />
    );
  }

  const leTan = coQuyen(nd, "le_tan");
  const bacSi = coQuyen(nd, "bac_si") && (nd.vai_tro !== "bac_si" || nd.id === lich.bac_si_id);
  const dangCho = DANG_CHO.includes(lich.trang_thai);

  const tiepDon = () =>
    lam("tiep-don", async () => {
      await goiApi(`/lich-hen/${lich.id}/tiep-don`, "POST");
      tb.thanhCong(`Đã tiếp đón ${lich.benh_nhan_ten}`);
      capNhat();
      dongHet();
    });
  const khongDen = () =>
    lam("khong-den", async () => {
      await goiApi(`/lich-hen/${lich.id}/khong-den`, "POST");
      tb.thanhCong("Đã ghi nhận khách không đến");
      capNhat();
      dongHet();
    });
  const huy = () =>
    lam("huy", async () => {
      if (!lyDoId) throw new Error("Chọn lý do hủy");
      await goiApi(`/lich-hen/${lich.id}/huy`, "POST", {
        ben_huy: benHuy,
        ly_do_huy_id: Number(lyDoId),
        ghi_chu: ghiChu || undefined,
      });
      tb.thanhCong("Đã hủy lịch hẹn");
      capNhat();
      dongHet();
    });
  const kham = () =>
    lam("kham", async () => {
      const p = lich.phieu_id ? { id: lich.phieu_id } : await goiApi<PhieuChiTiet>("/phieu", "POST", { lich_hen_id: lich.id });
      router.push(`/kham/${p.id}`);
    });
  const lapHoaDon = () =>
    lam("hoa-don", async () => {
      const hd = await goiApi<HoaDonChiTiet>("/hoa-don", "POST", { phieu_dieu_tri_id: lich.phieu_id });
      router.push(`/hoa-don/${hd.id}`);
    });

  return (
    <HopThoai mo dong={dongHet} tieuDe={cheDo === "huy" ? "Hủy lịch hẹn" : "Lịch hẹn"}>
      <dl className="grid grid-cols-[7rem_1fr] gap-x-3 gap-y-1.5 text-sm">
        <dt className="text-slate-500">Bệnh nhân</dt>
        <dd>
          <Link href={`/benh-nhan/${lich.benh_nhan_id}`} className="font-medium text-teal-800 hover:underline">
            {lich.benh_nhan_ten}
          </Link>{" "}
          ({lich.nam_sinh}) · {lich.ma_benh_nhan}
          <div className="text-slate-500">{lich.so_dien_thoai}</div>
        </dd>
        <dt className="text-slate-500">Thời gian</dt>
        <dd>
          {dinhDangGio(lich.gio_bat_dau)}–{dinhDangGio(lich.gio_ket_thuc)}, {tenThu(lich.ngay)} {dinhDangNgay(lich.ngay)}
        </dd>
        <dt className="text-slate-500">Bác sĩ · Ghế</dt>
        <dd>
          {lich.bac_si_ten} · {lich.ghe_ten}
        </dd>
        <dt className="text-slate-500">Việc cần làm</dt>
        <dd>{lich.dich_vu_ten ?? "—"}{lich.noi_dung && <div className="text-slate-500">{lich.noi_dung}</div>}</dd>
        <dt className="text-slate-500">Trạng thái</dt>
        <dd className="flex flex-wrap items-center gap-2">
          <NhanTrangThai trangThai={lich.trang_thai} />
          {lich.la_khach_vang_lai && <span className="text-xs text-slate-500">Khách vãng lai</span>}
        </dd>
        {lich.trang_thai === "da_huy" && (
          <>
            <dt className="text-slate-500">Lý do hủy</dt>
            <dd>
              {lich.ly_do_huy} {lich.ben_huy && `(${NHAN_BEN_HUY[lich.ben_huy]})`}
            </dd>
          </>
        )}
      </dl>

      {cheDo === "huy" ? (
        <div className="mt-4 flex flex-col gap-3 border-t border-slate-200 pt-4">
          <fieldset className="flex flex-wrap gap-4 text-sm">
            <legend className="mb-1 text-sm font-medium text-slate-700">Ai hủy?</legend>
            {BEN_HUY.map((b) => (
              <label key={b} className="flex items-center gap-2">
                <input type="radio" name="ben_huy" checked={benHuy === b} onChange={() => setBenHuy(b)} className="accent-teal-700" />
                {NHAN_BEN_HUY[b]}
              </label>
            ))}
          </fieldset>
          <Truong nhan="Lý do" batBuoc>
            {(id) => (
              <select id={id} className="o-nhap" value={lyDoId} onChange={(e) => setLyDoId(e.target.value)}>
                <option value="">— Chọn lý do —</option>
                {dm?.ly_do_huy.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.ten}
                  </option>
                ))}
              </select>
            )}
          </Truong>
          <Truong nhan="Ghi chú">
            {(id) => <input id={id} className="o-nhap" value={ghiChu} onChange={(e) => setGhiChu(e.target.value)} />}
          </Truong>
          <div className="flex justify-end gap-2">
            <Nut kieu="phu" onClick={() => setCheDo("xem")}>
              Quay lại
            </Nut>
            <Nut kieu="nguy-hiem" onClick={huy} dangXuLy={dangLam === "huy"} disabled={!lyDoId}>
              Xác nhận hủy
            </Nut>
          </div>
        </div>
      ) : (
        <div className="mt-5 flex flex-wrap justify-end gap-2 border-t border-slate-200 pt-4">
          {leTan && dangCho && (
            <>
              <Nut kieu="phu" onClick={() => setCheDo("huy")}>
                Hủy lịch
              </Nut>
              <Nut kieu="phu" onClick={() => setCheDo("doi")}>
                Đổi lịch
              </Nut>
              {daToiGio(lich) && (
                <Nut kieu="phu" onClick={khongDen} dangXuLy={dangLam === "khong-den"}>
                  Không đến
                </Nut>
              )}
              {lich.ngay === homNay() && (
                <Nut onClick={tiepDon} dangXuLy={dangLam === "tiep-don"}>
                  Tiếp đón
                </Nut>
              )}
            </>
          )}
          {bacSi && (lich.trang_thai === "da_den" || (lich.trang_thai === "da_kham" && lich.phieu_id)) && (
            <Nut onClick={kham} dangXuLy={dangLam === "kham"}>
              {lich.phieu_id ? "Mở phiếu điều trị" : "Bắt đầu khám"}
            </Nut>
          )}
          {!bacSi && lich.phieu_id && (
            <Link href={`/kham/${lich.phieu_id}`} className="rounded-lg px-3.5 py-2 text-sm font-medium text-teal-800 hover:bg-teal-50">
              Xem phiếu điều trị
            </Link>
          )}
          {leTan && lich.phieu_hoan_tat && !lich.hoa_don_id && (
            <Nut onClick={lapHoaDon} dangXuLy={dangLam === "hoa-don"}>
              Lập hóa đơn
            </Nut>
          )}
          {leTan && lich.hoa_don_id && (
            <Link href={`/hoa-don/${lich.hoa_don_id}`} className="rounded-lg bg-teal-700 px-3.5 py-2 text-sm font-medium text-white hover:bg-teal-800">
              Xem hóa đơn
            </Link>
          )}
        </div>
      )}
    </HopThoai>
  );
}
