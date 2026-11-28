"use client";

import {
  type DoiSoatDaGhi,
  type DoiSoatNgay,
  dinhDangNgay,
  dinhDangThoiDiem,
  dinhDangTien,
  gioCuaThoiDiem,
  homNay,
  NHAN_HINH_THUC,
  tenThu,
} from "@nhakhoa/shared";
import Link from "next/link";
import { type FormEvent, useState } from "react";
import { useThongBao } from "@/components/thong-bao";
import { DangTai, KhungLoi, Nut, Rong, Truong } from "@/components/ui";
import { goiApi, loiTheoTruong, useApi } from "@/lib/api";

/** UC24 — đếm két cuối ngày so với tiền mặt hệ thống ghi nhận; chuyển khoản liệt kê riêng để đối chiếu sao kê */
export function DoiSoat() {
  const [ngay, setNgay] = useState(homNay());
  const { data, error, isLoading, mutate } = useApi<DoiSoatNgay>(`/doi-soat?ngay=${ngay}`);
  const lichSu = useApi<DoiSoatDaGhi[]>(`/doi-soat/lich-su?thang=${ngay.slice(0, 7)}`);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <label htmlFor="ngay-doi-soat" className="text-sm font-medium text-slate-700">
          Ngày
        </label>
        <input
          id="ngay-doi-soat"
          type="date"
          className="o-nhap w-auto py-1"
          max={homNay()}
          value={ngay}
          onChange={(e) => e.target.value && setNgay(e.target.value)}
        />
        <span className="text-sm text-slate-500">{tenThu(ngay)}</span>
      </div>

      {error ? (
        <KhungLoi loi={error} thuLai={() => mutate()} />
      ) : isLoading || !data ? (
        <DangTai />
      ) : (
        <div className="grid gap-4 lg:grid-cols-5">
          <div className="flex min-w-0 flex-col gap-4 lg:col-span-2">
            <FormDemKet
              key={`${data.ngay}-${data.da_doi_soat?.id ?? 0}`}
              data={data}
              xong={(moi) => {
                mutate(moi, { revalidate: false });
                lichSu.mutate();
              }}
            />
          </div>
          <div className="flex min-w-0 flex-col gap-4 lg:col-span-3">
            <BangKhoanThu data={data} hinhThuc="chuyen_khoan" tieuDe="Chuyển khoản — đối chiếu với sao kê ngân hàng" />
            <BangKhoanThu data={data} hinhThuc="tien_mat" tieuDe="Tiền mặt" />
          </div>
        </div>
      )}

      <section className="the overflow-x-auto">
        <h2 className="border-b border-slate-200 px-3 py-2 text-sm font-medium text-slate-700">
          Đối soát tháng {ngay.slice(5, 7)}/{ngay.slice(0, 4)}
        </h2>
        {!lichSu.data ? (
          <DangTai />
        ) : lichSu.data.length === 0 ? (
          <Rong>Chưa có ngày nào đối soát.</Rong>
        ) : (
          <table className="bang">
            <thead>
              <tr>
                <th>Ngày</th>
                <th className="text-right">Hệ thống</th>
                <th className="text-right">Két đếm</th>
                <th className="text-right">Lệch</th>
                <th className="text-right">Chuyển khoản</th>
                <th>Ghi chú</th>
              </tr>
            </thead>
            <tbody>
              {lichSu.data.map((d) => (
                <tr key={d.id} className="cursor-pointer hover:bg-slate-50" onClick={() => setNgay(d.ngay)}>
                  <td className="whitespace-nowrap">{dinhDangNgay(d.ngay)}</td>
                  <td className="text-right whitespace-nowrap">{dinhDangTien(d.tien_mat_he_thong)}</td>
                  <td className="text-right whitespace-nowrap">{dinhDangTien(d.tien_mat_dem)}</td>
                  <td className={`text-right whitespace-nowrap ${d.chenh_lech ? "font-medium text-rose-700" : "text-slate-400"}`}>
                    {d.chenh_lech > 0 ? "+" : ""}
                    {dinhDangTien(d.chenh_lech)}
                  </td>
                  <td className="text-right whitespace-nowrap">{dinhDangTien(d.tong_chuyen_khoan)}</td>
                  <td className="text-slate-600">{d.ghi_chu ?? ""}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </div>
  );
}

function FormDemKet({ data, xong }: { data: DoiSoatNgay; xong: (d: DoiSoatNgay) => void }) {
  const tb = useThongBao();
  const ds = data.da_doi_soat;
  const [dem, setDem] = useState(ds ? String(ds.tien_mat_dem) : "");
  const [ghiChu, setGhiChu] = useState(ds?.ghi_chu ?? "");
  const [loi, setLoi] = useState<Record<string, string>>({});
  const [dangGui, setDangGui] = useState(false);
  const [demLai, setDemLai] = useState(!ds);

  const soDem = dem === "" ? null : Number(dem);
  const lech = soDem === null ? null : soDem - data.tien_mat_he_thong;
  // Có khoản thu sau lúc đối soát → số hệ thống đã khác số lúc ghi
  const lechSauDoiSoat = ds && ds.tien_mat_he_thong !== data.tien_mat_he_thong;

  const gui = async (e: FormEvent) => {
    e.preventDefault();
    if (lech !== 0 && !ghiChu.trim()) {
      setLoi({ ghi_chu: "Két lệch — ghi chú lý do" });
      return;
    }
    setDangGui(true);
    try {
      const moi = await goiApi<DoiSoatNgay>("/doi-soat", "POST", { ngay: data.ngay, tien_mat_dem: soDem, ghi_chu: ghiChu });
      tb.thanhCong("Đã lưu đối soát");
      setLoi({});
      xong(moi);
    } catch (err) {
      setLoi(loiTheoTruong(err));
      tb.loi(err);
    } finally {
      setDangGui(false);
    }
  };

  return (
    <section className="the p-4">
      <dl className="grid grid-cols-2 gap-3">
        <div>
          <dt className="text-xs text-slate-500">Tiền mặt hệ thống</dt>
          <dd className="text-xl font-semibold text-slate-900">{dinhDangTien(data.tien_mat_he_thong)}</dd>
        </div>
        <div>
          <dt className="text-xs text-slate-500">Chuyển khoản</dt>
          <dd className="text-xl font-semibold text-slate-900">{dinhDangTien(data.tong_chuyen_khoan)}</dd>
        </div>
      </dl>

      {ds && !demLai ? (
        <div className="mt-4 border-t border-slate-100 pt-3 text-sm">
          <div className="flex items-baseline justify-between">
            <span className="text-slate-600">Két đếm được</span>
            <b>{dinhDangTien(ds.tien_mat_dem)}</b>
          </div>
          <div className="flex items-baseline justify-between">
            <span className="text-slate-600">Chênh lệch</span>
            <b className={ds.chenh_lech ? "text-rose-700" : "text-emerald-700"}>
              {ds.chenh_lech > 0 ? "+" : ""}
              {dinhDangTien(ds.chenh_lech)}
            </b>
          </div>
          {ds.ghi_chu && <p className="mt-1 text-slate-600">{ds.ghi_chu}</p>}
          <p className="mt-2 text-xs text-slate-500">
            {ds.nhan_vien_ten} · {dinhDangThoiDiem(ds.created_at)}
          </p>
          {lechSauDoiSoat && (
            <p role="alert" className="mt-2 rounded-lg bg-amber-50 px-3 py-2 text-amber-900">
              Có khoản thu tiền mặt sau lúc đối soát (lúc đó hệ thống ghi {dinhDangTien(ds.tien_mat_he_thong)}). Hãy đếm lại két.
            </p>
          )}
          <Nut kieu="phu" className="mt-3" onClick={() => setDemLai(true)}>
            Đếm lại
          </Nut>
        </div>
      ) : (
        <form onSubmit={gui} noValidate className="mt-4 flex flex-col gap-3 border-t border-slate-100 pt-3">
          <Truong nhan="Tiền mặt đếm được trong két" batBuoc loi={loi.tien_mat_dem}>
            {(id) => (
              <input
                id={id}
                inputMode="numeric"
                className="o-nhap text-right text-lg"
                value={dem === "" ? "" : Number(dem).toLocaleString("vi-VN")}
                onChange={(e) => setDem(e.target.value.replace(/\D/g, ""))}
                placeholder="0"
                autoFocus
              />
            )}
          </Truong>
          {lech !== null && (
            <div className={`text-sm ${lech === 0 ? "text-emerald-700" : "font-medium text-rose-700"}`} role="status">
              {lech === 0 ? "Khớp với hệ thống" : `Lệch ${lech > 0 ? "+" : ""}${dinhDangTien(lech)}`}
            </div>
          )}
          <Truong nhan="Ghi chú" batBuoc={lech !== null && lech !== 0} loi={loi.ghi_chu}>
            {(id) => (
              <textarea id={id} rows={2} className="o-nhap" value={ghiChu} onChange={(e) => setGhiChu(e.target.value)} placeholder="Lý do lệch két (nếu có)" />
            )}
          </Truong>
          <div className="flex justify-end gap-2">
            {ds && (
              <Nut kieu="phu" onClick={() => setDemLai(false)}>
                Thôi
              </Nut>
            )}
            <Nut type="submit" dangXuLy={dangGui} disabled={soDem === null}>
              Lưu đối soát
            </Nut>
          </div>
        </form>
      )}
    </section>
  );
}

function BangKhoanThu({ data, hinhThuc, tieuDe }: { data: DoiSoatNgay; hinhThuc: "tien_mat" | "chuyen_khoan"; tieuDe: string }) {
  const ds = data.khoan_thu.filter((k) => k.hinh_thuc === hinhThuc);
  return (
    <section className="the overflow-x-auto">
      <h2 className="flex justify-between gap-2 border-b border-slate-200 px-3 py-2 text-sm font-medium text-slate-700">
        <span>{tieuDe}</span>
        <span className="shrink-0 text-slate-500">{ds.length} khoản</span>
      </h2>
      {ds.length === 0 ? (
        <Rong>Không có khoản {NHAN_HINH_THUC[hinhThuc].toLowerCase()} nào.</Rong>
      ) : (
        <table className="bang">
          <thead>
            <tr>
              <th>Giờ</th>
              <th>Hóa đơn</th>
              <th>Bệnh nhân</th>
              {hinhThuc === "chuyen_khoan" && <th>Mã giao dịch</th>}
              <th className="text-right">Số tiền</th>
            </tr>
          </thead>
          <tbody>
            {ds.map((k) => (
              <tr key={k.id}>
                <td className="whitespace-nowrap">{gioCuaThoiDiem(k.thu_luc)}</td>
                <td>
                  <Link href={`/hoa-don/${k.hoa_don_id}`} className="text-teal-800 hover:underline">
                    {k.ma_hoa_don}
                  </Link>
                </td>
                <td>
                  {k.benh_nhan_ten}
                  <div className="text-xs text-slate-500">thu: {k.nguoi_thu_ten}</div>
                </td>
                {hinhThuc === "chuyen_khoan" && <td className="font-mono text-xs">{k.ma_giao_dich_nh ?? "—"}</td>}
                <td className="text-right whitespace-nowrap">{dinhDangTien(k.so_tien)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}
