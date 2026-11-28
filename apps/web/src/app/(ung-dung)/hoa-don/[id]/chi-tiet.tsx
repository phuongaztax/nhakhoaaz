"use client";

import {
  dinhDangThoiDiem,
  dinhDangTien,
  HINH_THUC_THANH_TOAN,
  type HinhThucThanhToan,
  type HoaDonChiTiet,
  NHAN_HINH_THUC,
} from "@nhakhoa/shared";
import Link from "next/link";
import { useParams } from "next/navigation";
import { type FormEvent, useState } from "react";
import { useThongBao } from "@/components/thong-bao";
import { DangTai, HopThoai, KhungLoi, Nhan, Nut, TieuDeTrang, Truong } from "@/components/ui";
import { goiApi, useApi } from "@/lib/api";

const chiSo = (s: string) => s.replace(/\D/g, "");

export function ChiTietHoaDon() {
  const { id } = useParams<{ id: string }>();
  const tb = useThongBao();
  const { data: hd, error, isLoading, mutate } = useApi<HoaDonChiTiet>(`/hoa-don/${id}`);
  const [moHuy, setMoHuy] = useState(false);
  const [lyDoHuy, setLyDoHuy] = useState("");
  const [dangXuLy, setDangXuLy] = useState<string | null>(null);

  if (error) return <KhungLoi loi={error} thuLai={() => mutate()} />;
  if (isLoading || !hd) return <DangTai />;

  const hieuLuc = hd.trang_thai === "hieu_luc";
  const chuaThu = hd.thanh_toan.length === 0;

  const thucHien = async (ten: string, duongDan: string, body: unknown, thongBao: string) => {
    setDangXuLy(ten);
    try {
      await mutate(await goiApi<HoaDonChiTiet>(duongDan, "POST", body), { revalidate: false });
      tb.thanhCong(thongBao);
      return true;
    } catch (e) {
      tb.loi(e);
      return false;
    } finally {
      setDangXuLy(null);
    }
  };

  return (
    <>
      <TieuDeTrang
        tieuDe={`Hóa đơn ${hd.ma_hoa_don}`}
        phu={
          <span className="flex flex-wrap items-center gap-2">
            {dinhDangThoiDiem(hd.ngay_lap)} · lập bởi {hd.nguoi_lap_ten}
            {!hieuLuc && <Nhan mau="bg-rose-50 text-rose-700 ring-rose-200">Đã hủy</Nhan>}
            {hieuLuc && hd.con_no === 0 && <Nhan mau="bg-emerald-50 text-emerald-800 ring-emerald-200">Đã thanh toán đủ</Nhan>}
          </span>
        }
        hanhDong={
          <>
            {hieuLuc && chuaThu && (
              <Nut kieu="phu" onClick={() => setMoHuy(true)}>
                Hủy hóa đơn
              </Nut>
            )}
            <Nut kieu="phu" onClick={() => window.print()}>
              In
            </Nut>
          </>
        }
      />

      <div className="grid gap-4 lg:grid-cols-[1fr_22rem]">
        <section className="the">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-4 py-3 text-sm">
            <div>
              <Link href={`/benh-nhan/${hd.benh_nhan_id}`} className="font-semibold text-teal-800 hover:underline print:text-slate-900">
                {hd.benh_nhan_ten}
              </Link>
              <span className="text-slate-500">
                {" "}
                · {hd.ma_benh_nhan} · {hd.so_dien_thoai}
              </span>
            </div>
            {hd.phieu_dieu_tri_id && (
              <Link href={`/kham/${hd.phieu_dieu_tri_id}`} className="text-teal-800 hover:underline print:hidden">
                Phiếu điều trị ›
              </Link>
            )}
            {hd.loai === "lieu_trinh" && <span className="text-slate-500">Hóa đơn liệu trình — trả theo đợt</span>}
          </div>
          <div className="overflow-x-auto">
            <table className="bang">
              <thead>
                <tr>
                  <th>Nội dung</th>
                  <th className="text-right">SL</th>
                  <th className="text-right">Đơn giá</th>
                  <th className="text-right">Giảm</th>
                  <th className="text-right">Thành tiền</th>
                </tr>
              </thead>
              <tbody>
                {hd.dong.map((d) => (
                  <tr key={d.id}>
                    <td>
                      {d.mo_ta}
                      {d.bac_si_ten && d.loai !== "thuoc" && <div className="text-xs text-slate-500">BS {d.bac_si_ten}</div>}
                    </td>
                    <td className="text-right">{d.so_luong}</td>
                    <td className="text-right whitespace-nowrap">{dinhDangTien(d.don_gia)}</td>
                    <td className="text-right whitespace-nowrap text-slate-500">{d.giam_gia ? `−${dinhDangTien(d.giam_gia)}` : ""}</td>
                    <td className="text-right font-medium whitespace-nowrap">{dinhDangTien(d.thanh_tien)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <dl className="ml-auto grid max-w-xs grid-cols-2 gap-x-4 gap-y-1 px-4 py-3 text-sm">
            <dt className="text-slate-500">Tổng trước giảm</dt>
            <dd className="text-right">{dinhDangTien(hd.tong_truoc_giam)}</dd>
            {hd.tong_giam > 0 && (
              <>
                <dt className="text-slate-500">Giảm giá</dt>
                <dd className="text-right">−{dinhDangTien(hd.tong_giam)}</dd>
              </>
            )}
            <dt className="font-semibold">Phải trả</dt>
            <dd className="text-right font-semibold">{dinhDangTien(hd.tong_tien)}</dd>
            <dt className="text-slate-500">Đã thu</dt>
            <dd className="text-right">{dinhDangTien(hd.da_thu)}</dd>
            <dt className="font-semibold text-amber-800">Còn nợ</dt>
            <dd className="text-right text-lg font-semibold text-amber-800">{dinhDangTien(hd.con_no)}</dd>
          </dl>
          {hd.ly_do_giam && (
            <p className="border-t border-slate-100 px-4 py-2 text-xs text-slate-500">
              Giảm giá: {hd.ly_do_giam}
              {hd.nguoi_duyet_giam_ten && ` — duyệt bởi ${hd.nguoi_duyet_giam_ten}`}. Giảm ở tổng được chia xuống từng dòng theo tỷ lệ.
            </p>
          )}
        </section>

        <div className="flex flex-col gap-4 print:hidden">
          {hieuLuc && hd.con_no > 0 && (
            <FormThuTien
              key={hd.con_no}
              conNo={hd.con_no}
              dangXuLy={dangXuLy === "thu"}
              thu={(body) => thucHien("thu", `/hoa-don/${hd.id}/thanh-toan`, body, `Đã thu ${dinhDangTien(body.so_tien)}`)}
            />
          )}
          {hieuLuc && chuaThu && (
            <FormGiamGia
              tongTruocGiam={hd.tong_truoc_giam}
              dangXuLy={dangXuLy === "giam"}
              giam={(body) => thucHien("giam", `/hoa-don/${hd.id}/giam-gia`, body, "Đã áp dụng giảm giá")}
            />
          )}
          <section className="the p-4 text-sm">
            <h2 className="mb-2 font-semibold text-slate-700">Các lần thu ({hd.thanh_toan.length})</h2>
            {hd.thanh_toan.length === 0 ? (
              <p className="text-slate-500">Chưa thu lần nào.</p>
            ) : (
              <ol className="flex flex-col gap-2">
                {hd.thanh_toan.map((t) => (
                  <li key={t.id} className="flex justify-between gap-2">
                    <div>
                      <div>{dinhDangThoiDiem(t.thu_luc)}</div>
                      <div className="text-xs text-slate-500">
                        {NHAN_HINH_THUC[t.hinh_thuc]}
                        {t.ma_giao_dich_nh && ` · ${t.ma_giao_dich_nh}`} · {t.nguoi_thu_ten}
                        {t.ghi_chu && ` · ${t.ghi_chu}`}
                      </div>
                    </div>
                    <div className="font-medium whitespace-nowrap">{dinhDangTien(t.so_tien)}</div>
                  </li>
                ))}
              </ol>
            )}
          </section>
        </div>
      </div>

      <HopThoai mo={moHuy} dong={() => setMoHuy(false)} tieuDe="Hủy hóa đơn">
        <p className="mb-3 text-sm text-slate-600">
          Chỉ hủy được hóa đơn chưa thu tiền. Sau khi hủy, phiếu điều trị quay về danh sách chờ lập hóa đơn.
        </p>
        <Truong nhan="Lý do hủy" batBuoc>
          {(idTruong) => <input id={idTruong} className="o-nhap" value={lyDoHuy} onChange={(e) => setLyDoHuy(e.target.value)} />}
        </Truong>
        <div className="mt-4 flex justify-end gap-2">
          <Nut kieu="phu" onClick={() => setMoHuy(false)}>
            Quay lại
          </Nut>
          <Nut
            kieu="nguy-hiem"
            disabled={!lyDoHuy.trim()}
            dangXuLy={dangXuLy === "huy"}
            onClick={async () => {
              if (await thucHien("huy", `/hoa-don/${hd.id}/huy`, { ly_do: lyDoHuy }, "Đã hủy hóa đơn")) setMoHuy(false);
            }}
          >
            Hủy hóa đơn
          </Nut>
        </div>
      </HopThoai>
    </>
  );
}

function FormThuTien({
  conNo,
  dangXuLy,
  thu,
}: {
  conNo: number;
  dangXuLy: boolean;
  thu: (body: { so_tien: number; hinh_thuc: HinhThucThanhToan; ma_giao_dich_nh?: string; ghi_chu?: string }) => Promise<boolean>;
}) {
  const [soTien, setSoTien] = useState(String(conNo));
  const [hinhThuc, setHinhThuc] = useState<HinhThucThanhToan>("tien_mat");
  const [maGd, setMaGd] = useState("");
  const [ghiChu, setGhiChu] = useState("");
  const so = Number(soTien);

  const gui = (e: FormEvent) => {
    e.preventDefault();
    void thu({ so_tien: so, hinh_thuc: hinhThuc, ma_giao_dich_nh: maGd || undefined, ghi_chu: ghiChu || undefined });
  };

  return (
    <form onSubmit={gui} className="the flex flex-col gap-3 p-4">
      <h2 className="text-sm font-semibold text-slate-700">Thu tiền</h2>
      <Truong
        nhan="Số tiền (đ)"
        goiY={so > 0 ? `${dinhDangTien(so)}${so < conNo ? ` — còn nợ lại ${dinhDangTien(conNo - so)}` : ""}` : undefined}
        loi={so > conNo ? "Vượt quá số còn nợ" : undefined}
      >
        {(id) => <input id={id} inputMode="numeric" className="o-nhap text-base" value={soTien} onChange={(e) => setSoTien(chiSo(e.target.value))} />}
      </Truong>
      <fieldset className="flex gap-4 text-sm">
        <legend className="sr-only">Hình thức</legend>
        {HINH_THUC_THANH_TOAN.map((h) => (
          <label key={h} className="flex items-center gap-2">
            <input type="radio" name="hinh_thuc" checked={hinhThuc === h} onChange={() => setHinhThuc(h)} className="accent-teal-700" />
            {NHAN_HINH_THUC[h]}
          </label>
        ))}
      </fieldset>
      {hinhThuc === "chuyen_khoan" && (
        <Truong nhan="Mã giao dịch ngân hàng">
          {(id) => <input id={id} className="o-nhap" value={maGd} onChange={(e) => setMaGd(e.target.value)} />}
        </Truong>
      )}
      <Truong nhan="Ghi chú">
        {(id) => <input id={id} className="o-nhap" value={ghiChu} onChange={(e) => setGhiChu(e.target.value)} placeholder="VD: đợt 2" />}
      </Truong>
      <Nut type="submit" dangXuLy={dangXuLy} disabled={!so || so > conNo}>
        Thu {so > 0 ? dinhDangTien(so) : ""}
      </Nut>
    </form>
  );
}

function FormGiamGia({
  tongTruocGiam,
  dangXuLy,
  giam,
}: {
  tongTruocGiam: number;
  dangXuLy: boolean;
  giam: (body: { kieu: "tien" | "phan_tram"; gia_tri: number; ly_do: string }) => Promise<boolean>;
}) {
  const [kieu, setKieu] = useState<"phan_tram" | "tien">("phan_tram");
  const [giaTri, setGiaTri] = useState("");
  const [lyDo, setLyDo] = useState("");
  const so = Number(giaTri);
  const soTien = kieu === "phan_tram" ? Math.round((tongTruocGiam * so) / 100 / 1000) * 1000 : so;

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void giam({ kieu, gia_tri: so, ly_do: lyDo });
      }}
      className="the flex flex-col gap-3 p-4"
    >
      <h2 className="text-sm font-semibold text-slate-700">Giảm giá</h2>
      <div className="flex gap-2">
        <select className="o-nhap w-28" value={kieu} onChange={(e) => setKieu(e.target.value as "tien" | "phan_tram")} aria-label="Kiểu giảm">
          <option value="phan_tram">%</option>
          <option value="tien">Số tiền</option>
        </select>
        <input
          className="o-nhap"
          inputMode="numeric"
          value={giaTri}
          onChange={(e) => setGiaTri(chiSo(e.target.value))}
          aria-label="Giá trị giảm"
          placeholder={kieu === "phan_tram" ? "VD: 10" : "VD: 50000"}
        />
      </div>
      {so > 0 && <p className="text-xs text-slate-500">Giảm {dinhDangTien(soTien)} trên tổng {dinhDangTien(tongTruocGiam)}</p>}
      <Truong nhan="Lý do" batBuoc>
        {(id) => <input id={id} className="o-nhap" value={lyDo} onChange={(e) => setLyDo(e.target.value)} placeholder="VD: khách quen" />}
      </Truong>
      <p className="text-xs text-slate-500">Chỉ giảm được trước khi thu tiền. Giảm lần nữa sẽ thay thế mức giảm cũ.</p>
      <Nut type="submit" kieu="phu" dangXuLy={dangXuLy} disabled={!so || !lyDo.trim() || soTien > tongTruocGiam}>
        Áp dụng giảm giá
      </Nut>
    </form>
  );
}
