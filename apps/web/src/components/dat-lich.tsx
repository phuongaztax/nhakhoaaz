"use client";

import { dinhDangNgay, homNay, type KhungTrong, type LichHen, tenThu } from "@nhakhoa/shared";
import { useState } from "react";
import { goiApi, useApi } from "@/lib/api";
import { useDanhMuc } from "@/lib/danh-muc";
import { ChonBenhNhan } from "./benh-nhan";
import { useThongBao } from "./thong-bao";
import { DangTai, HopThoai, KhungLoi, Nut, Rong, Truong } from "./ui";

interface BenhNhanChon {
  id: number;
  ho_ten: string;
  nam_sinh: number;
  ma_benh_nhan: string;
}

/**
 * Đặt lịch (UC02), đổi lịch (UC03 — truyền lichDoi), hẹn tái khám (UC17 — truyền bacSiCoDinh).
 * Chỉ hiện khung còn trống: bác sĩ có ca trực + chưa có lịch, còn ghế (UC01).
 */
export function HopThoaiDatLich({
  mo,
  dong,
  xong,
  benhNhan,
  bacSiCoDinh,
  lichDoi,
  lieuTrinhId,
  ngayMacDinh,
}: {
  mo: boolean;
  dong: () => void;
  xong?: (lh: LichHen) => void;
  benhNhan?: BenhNhanChon;
  bacSiCoDinh?: { id: number; ho_ten: string };
  lichDoi?: LichHen;
  lieuTrinhId?: number;
  ngayMacDinh?: string;
}) {
  const tieuDe = lichDoi ? "Đổi lịch hẹn" : bacSiCoDinh ? "Hẹn buổi tái khám" : "Đặt lịch hẹn";
  return (
    <HopThoai mo={mo} dong={dong} tieuDe={tieuDe} rong="max-w-2xl">
      <NoiDungDatLich
        dong={dong}
        xong={xong}
        benhNhan={
          benhNhan ??
          (lichDoi && {
            id: lichDoi.benh_nhan_id,
            ho_ten: lichDoi.benh_nhan_ten,
            nam_sinh: lichDoi.nam_sinh,
            ma_benh_nhan: lichDoi.ma_benh_nhan,
          })
        }
        bacSiCoDinh={bacSiCoDinh}
        lichDoi={lichDoi}
        lieuTrinhId={lieuTrinhId}
        ngayMacDinh={ngayMacDinh}
      />
    </HopThoai>
  );
}

function NoiDungDatLich({
  dong,
  xong,
  benhNhan,
  bacSiCoDinh,
  lichDoi,
  lieuTrinhId,
  ngayMacDinh,
}: {
  dong: () => void;
  xong?: (lh: LichHen) => void;
  benhNhan?: BenhNhanChon;
  bacSiCoDinh?: { id: number; ho_ten: string };
  lichDoi?: LichHen;
  lieuTrinhId?: number;
  ngayMacDinh?: string;
}) {
  const tb = useThongBao();
  const { data: dm } = useDanhMuc();
  const [bn, setBn] = useState<BenhNhanChon | undefined>(benhNhan);
  const [dichVuId, setDichVuId] = useState<string>(lichDoi?.dich_vu_du_kien_id?.toString() ?? "");
  const [bacSiId, setBacSiId] = useState<string>(
    bacSiCoDinh?.id.toString() ?? lichDoi?.bac_si_id.toString() ?? "",
  );
  const [ngay, setNgay] = useState(lichDoi?.ngay ?? ngayMacDinh ?? homNay());
  const [khung, setKhung] = useState<KhungTrong | null>(null);
  const [bacSiKhung, setBacSiKhung] = useState<string>("");
  const [gheId, setGheId] = useState<string>("");
  const [noiDung, setNoiDung] = useState(lichDoi?.noi_dung ?? "");
  const [dangGui, setDangGui] = useState(false);

  const { data: dsKhung, error, isLoading, mutate } = useApi<KhungTrong[]>(
    bn ? `/lich-hen/khung-trong?ngay=${ngay}&benh_nhan_id=${bn.id}${bacSiId ? `&bac_si_id=${bacSiId}` : ""}` : null,
  );

  if (!bn) {
    return <ChonBenhNhan chon={(b) => setBn(b)} />;
  }

  const chonKhung = (k: KhungTrong) => {
    setKhung(k);
    setBacSiKhung(bacSiId || String(k.bac_si_trong[0]?.id ?? ""));
    setGheId("");
  };

  const gui = async () => {
    if (!khung) return;
    const bacSi = Number(bacSiId || bacSiKhung);
    setDangGui(true);
    try {
      const lh = lichDoi
        ? await goiApi<LichHen>(`/lich-hen/${lichDoi.id}`, "PATCH", {
            bac_si_id: bacSi,
            ghe_id: gheId ? Number(gheId) : undefined,
            ngay,
            gio_bat_dau: khung.gio,
          })
        : await goiApi<LichHen>("/lich-hen", "POST", {
            benh_nhan_id: bn.id,
            bac_si_id: bacSi,
            ghe_id: gheId ? Number(gheId) : undefined,
            ngay,
            gio_bat_dau: khung.gio,
            dich_vu_du_kien_id: dichVuId ? Number(dichVuId) : undefined,
            noi_dung: noiDung || undefined,
            lieu_trinh_id: lieuTrinhId,
          });
      tb.thanhCong(
        `${lichDoi ? "Đã đổi" : "Đã đặt"} lịch ${lh.gio_bat_dau.slice(0, 5)} ${dinhDangNgay(lh.ngay)} — ${lh.bac_si_ten}, ${lh.ghe_ten}`,
      );
      xong?.(lh);
      dong();
    } catch (e) {
      tb.loi(e);
      setKhung(null);
      mutate(); // khung có thể vừa bị người khác đặt
    } finally {
      setDangGui(false);
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-teal-50 px-3 py-2 text-sm">
        <span>
          Bệnh nhân: <b>{bn.ho_ten}</b> ({bn.nam_sinh}) · {bn.ma_benh_nhan}
        </span>
        {!benhNhan && (
          <Nut kieu="nhat" nho onClick={() => setBn(undefined)}>
            Đổi bệnh nhân
          </Nut>
        )}
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {!lichDoi && (
          <Truong nhan="Việc cần làm">
            {(id) => (
              <select id={id} className="o-nhap" value={dichVuId} onChange={(e) => setDichVuId(e.target.value)}>
                <option value="">— Chưa rõ / khám —</option>
                {dm?.dich_vu.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.ten}
                  </option>
                ))}
              </select>
            )}
          </Truong>
        )}
        <Truong nhan="Bác sĩ">
          {(id) => (
            <select
              id={id}
              className="o-nhap"
              value={bacSiId}
              disabled={!!bacSiCoDinh}
              onChange={(e) => {
                setBacSiId(e.target.value);
                setKhung(null);
              }}
            >
              <option value="">Bác sĩ nào cũng được</option>
              {dm?.bac_si.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.ho_ten}
                  {b.la_ban_thoi_gian ? " (bán thời gian)" : ""}
                </option>
              ))}
            </select>
          )}
        </Truong>
        <Truong nhan="Ngày" goiY={tenThu(ngay)}>
          {(id) => (
            <input
              id={id}
              type="date"
              className="o-nhap"
              min={homNay()}
              value={ngay}
              onChange={(e) => {
                if (e.target.value) setNgay(e.target.value);
                setKhung(null);
              }}
            />
          )}
        </Truong>
      </div>

      <section aria-label="Khung giờ còn trống">
        <h3 className="mb-2 text-sm font-medium text-slate-700">Khung giờ còn trống</h3>
        {error ? (
          <KhungLoi loi={error} thuLai={() => mutate()} />
        ) : isLoading || !dsKhung ? (
          <DangTai />
        ) : dsKhung.length === 0 ? (
          <Rong>Không còn khung trống (bác sĩ không trực, ngày nghỉ hoặc đã kín lịch). Thử ngày khác.</Rong>
        ) : (
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
            {dsKhung.map((k) => {
              const dangChon = khung?.gio === k.gio;
              return (
                <button
                  key={k.gio}
                  type="button"
                  onClick={() => chonKhung(k)}
                  aria-pressed={dangChon}
                  className={`rounded-lg border px-2 py-1.5 text-center ${
                    dangChon
                      ? "border-teal-700 bg-teal-700 text-white"
                      : "border-slate-200 bg-white hover:border-teal-500 hover:bg-teal-50"
                  }`}
                >
                  <div className="text-sm font-semibold">{k.gio}</div>
                  <div className={`text-[11px] ${dangChon ? "text-teal-50" : "text-slate-500"}`}>
                    {k.ghe_trong.length} ghế · {k.bac_si_trong.length} BS
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </section>

      {khung && (
        <div className="grid grid-cols-1 gap-3 rounded-lg border border-teal-200 bg-teal-50/40 p-3 sm:grid-cols-2">
          {!bacSiId && (
            <Truong nhan="Bác sĩ trống lúc này">
              {(id) => (
                <select id={id} className="o-nhap" value={bacSiKhung} onChange={(e) => setBacSiKhung(e.target.value)}>
                  {khung.bac_si_trong.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.ho_ten}
                    </option>
                  ))}
                </select>
              )}
            </Truong>
          )}
          <Truong nhan="Ghế">
            {(id) => (
              <select id={id} className="o-nhap" value={gheId} onChange={(e) => setGheId(e.target.value)}>
                <option value="">Tự xếp ghế trống</option>
                {khung.ghe_trong.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.ten}
                  </option>
                ))}
              </select>
            )}
          </Truong>
          {!lichDoi && (
            <Truong nhan="Ghi chú" className="sm:col-span-2">
              {(id) => (
                <input
                  id={id}
                  className="o-nhap"
                  value={noiDung}
                  onChange={(e) => setNoiDung(e.target.value)}
                  placeholder="VD: đau răng hàm dưới bên trái"
                />
              )}
            </Truong>
          )}
        </div>
      )}

      <div className="flex justify-end gap-2">
        <Nut kieu="phu" onClick={dong}>
          Đóng
        </Nut>
        <Nut onClick={gui} disabled={!khung} dangXuLy={dangGui}>
          {lichDoi ? "Đổi sang khung này" : `Đặt lịch${khung ? ` ${khung.gio}` : ""}`}
        </Nut>
      </div>
    </div>
  );
}
