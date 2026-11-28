"use client";

import {
  type BenhNhan,
  benhNhanSoHoaSchema,
  benhNhanSuaSchema,
  benhNhanTaoSchema,
  type BenhNhanTimKiem,
  dinhDangNgay,
  dinhDangTien,
  GIOI_TINH,
  NHAN_GIOI_TINH,
  TUOI_CAN_GIAM_HO,
} from "@nhakhoa/shared";
import { type FormEvent, useEffect, useState } from "react";
import { goiApi, loiTheoTruong, useApi } from "@/lib/api";
import { useThongBao } from "./thong-bao";
import { DangTai, Nhan, Nut, Rong, Truong } from "./ui";

// ---------------------------------------------------------------------
// Form thêm / sửa bệnh nhân (UC08, QĐ-02)
// ---------------------------------------------------------------------
const TRUONG_RONG = {
  ho_ten: "",
  nam_sinh: "",
  ngay_sinh: "",
  gioi_tinh: "",
  so_dien_thoai: "",
  dia_chi: "",
  nguoi_giam_ho_ten: "",
  quan_he_giam_ho: "",
  tien_su_benh: "",
  di_ung: "",
  ghi_chu: "",
  ngay_kham_cuoi_ho_so_giay: "",
};
type GiaTri = typeof TRUONG_RONG;

export function FormBenhNhan({
  banDau,
  goiYTim,
  soHoa,
  xong,
  huy,
}: {
  banDau?: BenhNhan;
  goiYTim?: string;
  /** UC10 — số hóa hồ sơ giấy: bắt buộc ngày khám cuối trên phiếu giấy */
  soHoa?: boolean;
  xong: (bn: BenhNhan) => void;
  huy: () => void;
}) {
  const tb = useThongBao();
  const [gt, setGt] = useState<GiaTri>(() => {
    if (banDau) {
      return Object.fromEntries(
        Object.keys(TRUONG_RONG).map((k) => [k, String(banDau[k as keyof BenhNhan] ?? "")]),
      ) as GiaTri;
    }
    const laSo = goiYTim && /^[\d\s.+-]+$/.test(goiYTim);
    return { ...TRUONG_RONG, so_dien_thoai: laSo ? goiYTim : "", ho_ten: laSo ? "" : (goiYTim ?? "") };
  });
  const [loi, setLoi] = useState<Record<string, string>>({});
  const [dangGui, setDangGui] = useState(false);
  // Bệnh nhân cũ có hồ sơ giấy quay lại → số hóa ngay lúc đăng ký (GĐ-15)
  const [coHoSoGiay, setCoHoSoGiay] = useState(Boolean(soHoa || banDau?.ngay_kham_cuoi_ho_so_giay));

  const namSinh = Number(gt.nam_sinh);
  const laTre = namSinh > 1900 && new Date().getFullYear() - namSinh < TUOI_CAN_GIAM_HO;
  const doi = (k: keyof GiaTri) => (e: { target: { value: string } }) => setGt((c) => ({ ...c, [k]: e.target.value }));

  const gui = async (e: FormEvent) => {
    e.preventDefault();
    const duLieu = {
      ...gt,
      gioi_tinh: gt.gioi_tinh || undefined,
      ngay_kham_cuoi_ho_so_giay: coHoSoGiay ? gt.ngay_kham_cuoi_ho_so_giay : undefined,
    };
    const kq = (banDau ? benhNhanSuaSchema : soHoa ? benhNhanSoHoaSchema : benhNhanTaoSchema).safeParse(duLieu);
    if (!kq.success) {
      setLoi(Object.fromEntries(kq.error.issues.map((i) => [i.path.join("."), i.message])));
      return;
    }
    setLoi({});
    setDangGui(true);
    try {
      const bn = banDau
        ? await goiApi<BenhNhan>(`/benh-nhan/${banDau.id}`, "PATCH", kq.data)
        : await goiApi<BenhNhan>(soHoa ? "/benh-nhan/so-hoa" : "/benh-nhan", "POST", kq.data);
      tb.thanhCong(
        banDau ? "Đã lưu thông tin bệnh nhân" : `Đã ${soHoa ? "số hóa hồ sơ" : "thêm bệnh nhân"} ${bn.ma_benh_nhan}`,
      );
      xong(bn);
    } catch (err) {
      setLoi(loiTheoTruong(err));
      tb.loi(err);
    } finally {
      setDangGui(false);
    }
  };

  return (
    <form onSubmit={gui} noValidate className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      <Truong nhan="Họ tên" batBuoc loi={loi.ho_ten} className="sm:col-span-2">
        {(id) => <input id={id} className="o-nhap" value={gt.ho_ten} onChange={doi("ho_ten")} autoFocus />}
      </Truong>
      <Truong nhan="Số điện thoại" batBuoc loi={loi.so_dien_thoai} goiY="Trẻ chưa có số riêng: ghi số của bố/mẹ">
        {(id) => <input id={id} inputMode="tel" className="o-nhap" value={gt.so_dien_thoai} onChange={doi("so_dien_thoai")} />}
      </Truong>
      <Truong nhan="Giới tính">
        {(id) => (
          <select id={id} className="o-nhap" value={gt.gioi_tinh} onChange={doi("gioi_tinh")}>
            <option value="">—</option>
            {GIOI_TINH.map((g) => (
              <option key={g} value={g}>
                {NHAN_GIOI_TINH[g]}
              </option>
            ))}
          </select>
        )}
      </Truong>
      <Truong nhan="Năm sinh" batBuoc loi={loi.nam_sinh}>
        {(id) => <input id={id} inputMode="numeric" className="o-nhap" value={gt.nam_sinh} onChange={doi("nam_sinh")} placeholder="VD: 1990" />}
      </Truong>
      <Truong nhan="Ngày sinh" batBuoc={laTre} loi={loi.ngay_sinh}>
        {(id) => <input id={id} type="date" className="o-nhap" value={gt.ngay_sinh} onChange={doi("ngay_sinh")} />}
      </Truong>
      {(laTre || gt.nguoi_giam_ho_ten) && (
        <>
          <Truong nhan="Người giám hộ" batBuoc={laTre} loi={loi.nguoi_giam_ho_ten}>
            {(id) => <input id={id} className="o-nhap" value={gt.nguoi_giam_ho_ten} onChange={doi("nguoi_giam_ho_ten")} />}
          </Truong>
          <Truong nhan="Quan hệ" batBuoc={laTre} loi={loi.quan_he_giam_ho}>
            {(id) => <input id={id} className="o-nhap" value={gt.quan_he_giam_ho} onChange={doi("quan_he_giam_ho")} placeholder="mẹ, bố, ông, bà…" />}
          </Truong>
        </>
      )}
      <Truong nhan="Địa chỉ" className="sm:col-span-2">
        {(id) => <input id={id} className="o-nhap" value={gt.dia_chi} onChange={doi("dia_chi")} />}
      </Truong>
      <Truong nhan="Dị ứng">
        {(id) => <input id={id} className="o-nhap" value={gt.di_ung} onChange={doi("di_ung")} placeholder="VD: Penicillin" />}
      </Truong>
      <Truong nhan="Tiền sử bệnh">
        {(id) => <input id={id} className="o-nhap" value={gt.tien_su_benh} onChange={doi("tien_su_benh")} />}
      </Truong>
      <Truong nhan="Ghi chú" className="sm:col-span-2">
        {(id) => <textarea id={id} rows={2} className="o-nhap" value={gt.ghi_chu} onChange={doi("ghi_chu")} />}
      </Truong>
      {!soHoa && !banDau?.ngay_kham_cuoi_ho_so_giay && (
        <label className="flex items-center gap-2 text-sm text-slate-700 sm:col-span-2">
          <input type="checkbox" checked={coHoSoGiay} onChange={(e) => setCoHoSoGiay(e.target.checked)} />
          Bệnh nhân cũ, có hồ sơ giấy (số hóa luôn)
        </label>
      )}
      {coHoSoGiay && (
        <Truong
          nhan="Ngày khám cuối trên hồ sơ giấy"
          batBuoc={soHoa}
          loi={loi.ngay_kham_cuoi_ho_so_giay}
          goiY="Dùng cho báo cáo bệnh nhân lâu chưa quay lại (R3)"
        >
          {(id) => (
            <input
              id={id}
              type="date"
              className="o-nhap"
              max={new Date().toISOString().slice(0, 10)}
              value={gt.ngay_kham_cuoi_ho_so_giay}
              onChange={doi("ngay_kham_cuoi_ho_so_giay")}
            />
          )}
        </Truong>
      )}
      <div className="flex justify-end gap-2 sm:col-span-2">
        <Nut kieu="phu" onClick={huy}>
          Hủy
        </Nut>
        <Nut type="submit" dangXuLy={dangGui}>
          {banDau ? "Lưu" : soHoa ? "Lưu hồ sơ" : "Thêm bệnh nhân"}
        </Nut>
      </div>
    </form>
  );
}

// ---------------------------------------------------------------------
// Ô tìm bệnh nhân theo SĐT / tên / mã — SĐT có thể trả nhiều người (QĐ-02)
// ---------------------------------------------------------------------
export function useTuKhoaTre(giaTri: string, ms = 300) {
  const [tre, setTre] = useState(giaTri);
  useEffect(() => {
    const t = setTimeout(() => setTre(giaTri), ms);
    return () => clearTimeout(t);
  }, [giaTri, ms]);
  return tre;
}

export function DongBenhNhan({ bn }: { bn: BenhNhanTimKiem }) {
  return (
    <div className="flex min-w-0 flex-1 flex-col gap-0.5 text-left">
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-medium text-slate-900">{bn.ho_ten}</span>
        <span className="text-sm text-slate-500">({bn.nam_sinh})</span>
        {bn.di_ung && <Nhan mau="bg-rose-50 text-rose-700 ring-rose-200">Dị ứng</Nhan>}
        {bn.con_no > 0 && <Nhan mau="bg-amber-50 text-amber-800 ring-amber-200">Nợ {dinhDangTien(bn.con_no)}</Nhan>}
      </div>
      <div className="text-xs text-slate-500">
        {bn.ma_benh_nhan} · {bn.so_dien_thoai}
        {bn.nguoi_giam_ho_ten && ` · GH: ${bn.nguoi_giam_ho_ten}`}
        {bn.lan_kham_cuoi && ` · Khám cuối ${dinhDangNgay(bn.lan_kham_cuoi)}`}
      </div>
    </div>
  );
}

export function ChonBenhNhan({ chon }: { chon: (bn: { id: number; ho_ten: string; nam_sinh: number; ma_benh_nhan: string }) => void }) {
  const [tuKhoa, setTuKhoa] = useState("");
  const [themMoi, setThemMoi] = useState(false);
  const q = useTuKhoaTre(tuKhoa.trim());
  const { data, isLoading } = useApi<BenhNhanTimKiem[]>(q.length >= 2 ? `/benh-nhan?q=${encodeURIComponent(q)}` : null);

  if (themMoi) {
    return <FormBenhNhan goiYTim={tuKhoa} xong={(bn) => chon(bn)} huy={() => setThemMoi(false)} />;
  }

  return (
    <div className="flex flex-col gap-3">
      <Truong nhan="Tìm bệnh nhân" goiY="Nhập số điện thoại, họ tên (có thể không dấu) hoặc mã BN">
        {(id) => (
          <input
            id={id}
            className="o-nhap"
            value={tuKhoa}
            onChange={(e) => setTuKhoa(e.target.value)}
            placeholder="VD: 0901 234 567 hoặc nguyen van an"
            autoFocus
            autoComplete="off"
          />
        )}
      </Truong>
      {q.length >= 2 &&
        (isLoading ? (
          <DangTai chu="Đang tìm…" />
        ) : data && data.length > 0 ? (
          <ul className="max-h-72 divide-y divide-slate-100 overflow-y-auto rounded-lg border border-slate-200">
            {data.map((bn) => (
              <li key={bn.id}>
                <button
                  type="button"
                  onClick={() => chon(bn)}
                  className="flex w-full items-center gap-3 px-3 py-2 hover:bg-teal-50 focus:bg-teal-50 focus:outline-none"
                >
                  <DongBenhNhan bn={bn} />
                  <span className="text-sm font-medium text-teal-700">Chọn</span>
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <Rong>Không tìm thấy bệnh nhân phù hợp.</Rong>
        ))}
      <div>
        <Nut kieu="phu" onClick={() => setThemMoi(true)}>
          + Thêm bệnh nhân mới
        </Nut>
      </div>
    </div>
  );
}
