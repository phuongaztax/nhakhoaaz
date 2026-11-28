"use client";

import {
  type BenhNhanChiTiet,
  dinhDangGio,
  dinhDangNgay,
  dinhDangThoiDiem,
  dinhDangTien,
  NHAN_GIOI_TINH,
  NHAN_PHAM_VI,
  NHAN_TRANG_THAI_LIEU_TRINH,
} from "@nhakhoa/shared";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { AnhScan } from "@/components/anh-scan";
import { FormBenhNhan } from "@/components/benh-nhan";
import { HopThoaiDatLich } from "@/components/dat-lich";
import { coQuyen, useNguoiDung } from "@/components/khung-ung-dung";
import { DangTai, HopThoai, KhungLoi, Nhan, NhanTrangThai, Nut, Rong, TieuDeTrang } from "@/components/ui";
import { useApi } from "@/lib/api";

type The = "dieu-tri" | "lich-hen" | "hoa-don" | "lieu-trinh";

export function HoSoBenhNhan() {
  const { id } = useParams<{ id: string }>();
  const nd = useNguoiDung();
  const { data, error, isLoading, mutate } = useApi<BenhNhanChiTiet>(`/benh-nhan/${id}`);
  const [the, setThe] = useState<The>("dieu-tri");
  const [sua, setSua] = useState(false);
  const [datLich, setDatLich] = useState(false);

  if (error) return <KhungLoi loi={error} thuLai={() => mutate()} />;
  if (isLoading || !data) return <DangTai />;
  const bn = data.benh_nhan;

  const cacThe: { ma: The; nhan: string; so: number }[] = [
    { ma: "dieu-tri", nhan: "Lịch sử điều trị", so: data.lich_su.length },
    { ma: "lich-hen", nhan: "Lịch hẹn", so: data.lich_hen.length },
    { ma: "hoa-don", nhan: "Hóa đơn", so: data.hoa_don.length },
    { ma: "lieu-trinh", nhan: "Liệu trình", so: data.lieu_trinh.length },
  ];

  return (
    <>
      <TieuDeTrang
        tieuDe={bn.ho_ten}
        phu={`${bn.ma_benh_nhan} · ${bn.nam_sinh}${bn.gioi_tinh ? ` · ${NHAN_GIOI_TINH[bn.gioi_tinh]}` : ""}`}
        hanhDong={
          <>
            {coQuyen(nd, "le_tan", "bac_si") && (
              <Nut kieu="phu" onClick={() => setSua(true)}>
                Sửa thông tin
              </Nut>
            )}
            {coQuyen(nd, "le_tan") && <Nut onClick={() => setDatLich(true)}>+ Đặt lịch</Nut>}
          </>
        }
      />

      {(bn.di_ung || bn.tien_su_benh) && (
        <div role="alert" className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          {bn.di_ung && (
            <div>
              <b>Dị ứng:</b> {bn.di_ung}
            </div>
          )}
          {bn.tien_su_benh && (
            <div>
              <b>Tiền sử:</b> {bn.tien_su_benh}
            </div>
          )}
        </div>
      )}

      <div className="mb-5 grid gap-4 lg:grid-cols-3">
        <section className="the p-4 lg:col-span-2">
          <h2 className="mb-3 text-sm font-semibold text-slate-700">Thông tin</h2>
          <dl className="grid grid-cols-[8rem_1fr] gap-x-3 gap-y-1.5 text-sm">
            <dt className="text-slate-500">Điện thoại</dt>
            <dd>{bn.so_dien_thoai}</dd>
            <dt className="text-slate-500">Ngày sinh</dt>
            <dd>{bn.ngay_sinh ? dinhDangNgay(bn.ngay_sinh) : `Năm ${bn.nam_sinh}`}</dd>
            {bn.nguoi_giam_ho_ten && (
              <>
                <dt className="text-slate-500">Người giám hộ</dt>
                <dd>
                  {bn.nguoi_giam_ho_ten} ({bn.quan_he_giam_ho})
                </dd>
              </>
            )}
            <dt className="text-slate-500">Địa chỉ</dt>
            <dd>{bn.dia_chi ?? "—"}</dd>
            {bn.ghi_chu && (
              <>
                <dt className="text-slate-500">Ghi chú</dt>
                <dd>{bn.ghi_chu}</dd>
              </>
            )}
            {(bn.so_hoa_tu_ho_so_giay || coQuyen(nd, "le_tan")) && (
              <>
                <dt className="text-slate-500">Hồ sơ giấy</dt>
                <dd>
                  {bn.so_hoa_tu_ho_so_giay ? (
                    <>Đã số hóa · khám cuối trên giấy {dinhDangNgay(bn.ngay_kham_cuoi_ho_so_giay)}</>
                  ) : (
                    <span className="text-slate-500">Không có</span>
                  )}
                  <AnhScan benhNhan={bn} capNhat={() => mutate()} />
                </dd>
              </>
            )}
          </dl>
          {data.cung_so_dien_thoai.length > 0 && (
            <div className="mt-3 border-t border-slate-100 pt-3 text-sm">
              <span className="text-slate-500">Dùng chung số điện thoại: </span>
              {data.cung_so_dien_thoai.map((x, i) => (
                <span key={x.id}>
                  {i > 0 && ", "}
                  <Link href={`/benh-nhan/${x.id}`} className="text-teal-800 hover:underline">
                    {x.ho_ten} ({x.nam_sinh})
                  </Link>
                </span>
              ))}
            </div>
          )}
        </section>
        <section className="the flex flex-col justify-center p-4">
          <div className="text-sm text-slate-500">Còn nợ</div>
          <div className={`text-2xl font-semibold ${data.tong_con_no > 0 ? "text-amber-700" : "text-slate-900"}`}>
            {dinhDangTien(data.tong_con_no)}
          </div>
          <div className="mt-1 text-xs text-slate-500">Khách hàng từ {dinhDangNgay(bn.created_at)}</div>
        </section>
      </div>

      <div role="tablist" className="mb-3 flex gap-1 overflow-x-auto border-b border-slate-200">
        {cacThe.map((t) => (
          <button
            key={t.ma}
            role="tab"
            aria-selected={the === t.ma}
            onClick={() => setThe(t.ma)}
            className={`-mb-px shrink-0 border-b-2 px-3 py-2 text-sm font-medium ${
              the === t.ma ? "border-teal-700 text-teal-800" : "border-transparent text-slate-500 hover:text-slate-800"
            }`}
          >
            {t.nhan} <span className="text-slate-400">({t.so})</span>
          </button>
        ))}
      </div>

      <div role="tabpanel">
        {the === "dieu-tri" &&
          (data.lich_su.length === 0 ? (
            <Rong>Chưa có lần khám nào trên hệ thống.</Rong>
          ) : (
            <ol className="flex flex-col gap-3">
              {data.lich_su.map((p) => (
                <li key={p.id} className="the p-4">
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                    <div className="text-sm">
                      <b>{dinhDangThoiDiem(p.thoi_gian_kham)}</b> · {p.bac_si_ten}
                      {!p.hoan_tat_luc && <Nhan mau="ml-2 bg-amber-50 text-amber-800 ring-amber-200">Đang khám</Nhan>}
                    </div>
                    <Link href={`/kham/${p.id}`} className="text-sm text-teal-800 hover:underline">
                      Xem phiếu ›
                    </Link>
                  </div>
                  {p.chan_doan && <p className="mb-2 text-sm text-slate-700">Chẩn đoán: {p.chan_doan}</p>}
                  <ul className="flex flex-wrap gap-1.5 text-sm">
                    {p.dong.map((d, i) => (
                      <li key={i} className="rounded-md bg-slate-100 px-2 py-0.5">
                        {d.dich_vu_ten}
                        <span className="text-slate-500">
                          {" "}
                          · {d.so_rang ? `răng ${d.so_rang}` : NHAN_PHAM_VI[d.pham_vi].toLowerCase()}
                        </span>
                      </li>
                    ))}
                  </ul>
                  {p.thuoc.length > 0 && (
                    <p className="mt-2 text-xs text-slate-500">
                      Thuốc: {p.thuoc.map((t) => `${t.ten} × ${t.so_luong} ${t.don_vi_tinh}`).join("; ")}
                    </p>
                  )}
                </li>
              ))}
            </ol>
          ))}

        {the === "lich-hen" &&
          (data.lich_hen.length === 0 ? (
            <Rong>Chưa có lịch hẹn.</Rong>
          ) : (
            <div className="the overflow-x-auto">
              <table className="bang">
                <thead>
                  <tr>
                    <th>Ngày giờ</th>
                    <th>Bác sĩ</th>
                    <th>Việc</th>
                    <th>Trạng thái</th>
                  </tr>
                </thead>
                <tbody>
                  {data.lich_hen.map((l) => (
                    <tr key={l.id}>
                      <td className="whitespace-nowrap">
                        <Link href={`/lich-hen?ngay=${l.ngay}`} className="text-teal-800 hover:underline">
                          {dinhDangGio(l.gio_bat_dau)} {dinhDangNgay(l.ngay)}
                        </Link>
                      </td>
                      <td>{l.bac_si_ten}</td>
                      <td>{l.dich_vu_ten ?? "—"}</td>
                      <td>
                        <NhanTrangThai trangThai={l.trang_thai} />
                        {l.ly_do_huy && <div className="text-xs text-slate-500">{l.ly_do_huy}</div>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ))}

        {the === "hoa-don" &&
          (data.hoa_don.length === 0 ? (
            <Rong>Chưa có hóa đơn.</Rong>
          ) : (
            <div className="the overflow-x-auto">
              <table className="bang">
                <thead>
                  <tr>
                    <th>Mã</th>
                    <th>Ngày lập</th>
                    <th className="text-right">Tổng</th>
                    <th className="text-right">Đã thu</th>
                    <th className="text-right">Còn nợ</th>
                  </tr>
                </thead>
                <tbody>
                  {data.hoa_don.map((h) => (
                    <tr key={h.id} className={h.trang_thai === "da_huy" ? "text-slate-400 line-through" : ""}>
                      <td>
                        {coQuyen(nd, "le_tan") ? (
                          <Link href={`/hoa-don/${h.id}`} className="text-teal-800 hover:underline">
                            {h.ma_hoa_don}
                          </Link>
                        ) : (
                          h.ma_hoa_don
                        )}
                        {h.loai === "lieu_trinh" && <span className="ml-1 text-xs text-slate-500">(liệu trình)</span>}
                      </td>
                      <td>{dinhDangNgay(h.ngay_lap)}</td>
                      <td className="text-right">{dinhDangTien(h.tong_tien)}</td>
                      <td className="text-right">{dinhDangTien(h.da_thu)}</td>
                      <td className={`text-right ${h.con_no > 0 ? "font-medium text-amber-700" : ""}`}>{dinhDangTien(h.con_no)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ))}

        {the === "lieu-trinh" &&
          (data.lieu_trinh.length === 0 ? (
            <Rong>Không có liệu trình.</Rong>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              {data.lieu_trinh.map((lt) => (
                <div key={lt.id} className="the p-4 text-sm">
                  <div className="flex items-start justify-between gap-2">
                    <div className="font-medium">{lt.ten}</div>
                    <Nhan>{NHAN_TRANG_THAI_LIEU_TRINH[lt.trang_thai]}</Nhan>
                  </div>
                  <div className="mt-1 text-slate-500">
                    {lt.bac_si_ten} · bắt đầu {dinhDangNgay(lt.ngay_bat_dau)}
                  </div>
                  <div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-100" aria-hidden>
                    <div className="h-full bg-teal-600" style={{ width: `${Math.min(100, (lt.so_buoi_da_lam / lt.so_buoi_du_kien) * 100)}%` }} />
                  </div>
                  <div className="mt-1 flex justify-between text-xs text-slate-600">
                    <span>
                      {lt.so_buoi_da_lam}/{lt.so_buoi_du_kien} buổi
                    </span>
                    <span>
                      Đã thu {dinhDangTien(lt.da_thu)} / {dinhDangTien(lt.tong_gia)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          ))}
      </div>

      <HopThoai mo={sua} dong={() => setSua(false)} tieuDe="Sửa thông tin bệnh nhân" rong="max-w-2xl">
        <FormBenhNhan
          banDau={bn}
          huy={() => setSua(false)}
          xong={() => {
            setSua(false);
            mutate();
          }}
        />
      </HopThoai>
      {datLich && (
        <HopThoaiDatLich
          mo
          dong={() => setDatLich(false)}
          benhNhan={{ id: bn.id, ho_ten: bn.ho_ten, nam_sinh: bn.nam_sinh, ma_benh_nhan: bn.ma_benh_nhan }}
          xong={() => mutate()}
        />
      )}
    </>
  );
}
