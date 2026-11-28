"use client";

import {
  type BaoCaoThang,
  type CanhBaoTonKho,
  dinhDangGio,
  dinhDangNgay,
  dinhDangSo,
  dinhDangTien,
  homNay,
  NHAN_BEN_HUY,
} from "@nhakhoa/shared";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import type { ReactNode } from "react";
import { DangTai, KhungLoi, Rong, TieuDeTrang } from "@/components/ui";
import { useApi } from "@/lib/api";

const dinhDangThang = (t: string) => `${t.slice(5, 7)}/${t.slice(0, 4)}`;

function OSo({ nhan, giaTri, phu }: { nhan: string; giaTri: string; phu?: ReactNode }) {
  return (
    <div className="the p-4">
      <div className="text-sm text-slate-500">{nhan}</div>
      <div className="mt-1 text-2xl font-semibold text-slate-900 tabular-nums">{giaTri}</div>
      {phu && <div className="mt-1 text-xs text-slate-600">{phu}</div>}
    </div>
  );
}

function Muc({ ma, tieuDe, phu, children }: { ma: string; tieuDe: string; phu?: string; children: ReactNode }) {
  return (
    <section className="the overflow-hidden" aria-labelledby={`muc-${ma}`}>
      <div className="border-b border-slate-200 px-4 py-2.5">
        <h2 id={`muc-${ma}`} className="text-sm font-semibold text-slate-800">
          <span className="mr-1.5 text-teal-700">{ma}</span>
          {tieuDe}
        </h2>
        {phu && <p className="text-xs text-slate-500">{phu}</p>}
      </div>
      <div className="max-h-96 overflow-auto">{children}</div>
    </section>
  );
}

/** Mức thay đổi: dấu + chữ, không chỉ dựa vào màu */
function ThayDoi({ pct }: { pct: number | null }) {
  if (pct === null) return <span>Chưa có tháng trước để so sánh</span>;
  const tang = pct >= 0;
  return (
    <span className={tang ? "text-emerald-700" : "text-rose-700"}>
      <span aria-hidden>{tang ? "▲" : "▼"}</span> {tang ? "Tăng" : "Giảm"} {Math.abs(pct).toLocaleString("vi-VN")}% so với tháng trước
    </span>
  );
}

/** GĐ-13 — cảnh báo tồn kho hiện ngay trên trang chủ của Quản lý */
function CanhBaoKho() {
  const { data } = useApi<CanhBaoTonKho[]>("/kho/canh-bao");
  if (!data?.length) return null;
  return (
    <div role="alert" className="mb-4 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-900">
      <b>{data.length} mặt hàng dưới ngưỡng tồn kho:</b>
      <span className="min-w-0 flex-1">
        {data
          .slice(0, 4)
          .map((c) => `${c.ten} (còn ${dinhDangSo(c.ton_kho)} ${c.don_vi_tinh})`)
          .join(", ")}
        {data.length > 4 && "…"}
      </span>
      <Link href="/kho?the=canh-bao" className="font-medium text-rose-900 underline">
        Xem kho
      </Link>
    </div>
  );
}

export function BaoCao() {
  const router = useRouter();
  const pathname = usePathname();
  const thang = useSearchParams().get("thang") ?? homNay().slice(0, 7);
  const { data: bc, error, isLoading, mutate } = useApi<BaoCaoThang>(`/bao-cao?thang=${thang}`);

  const thangNay = bc?.r8_doanh_thu_thang.find((r) => r.thang.startsWith(thang));
  const dangLaThangHienTai = thang === homNay().slice(0, 7);

  return (
    <>
      <TieuDeTrang
        tieuDe="Báo cáo tháng"
        phu={`Tháng ${dinhDangThang(thang)}${dangLaThangHienTai ? " — tính đến hôm nay" : ""}`}
        hanhDong={
          <input
            type="month"
            className="o-nhap w-auto"
            value={thang}
            max={homNay().slice(0, 7)}
            onChange={(e) => e.target.value && router.replace(`${pathname}?thang=${e.target.value}`)}
            aria-label="Chọn tháng"
          />
        }
      />
      <CanhBaoKho />

      {error ? (
        <KhungLoi loi={error} thuLai={() => mutate()} />
      ) : isLoading || !bc ? (
        <DangTai />
      ) : (
        <div className="flex flex-col gap-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <OSo
              nhan="Doanh thu tháng (R8)"
              giaTri={dinhDangTien(thangNay?.doanh_thu ?? 0)}
              phu={<ThayDoi pct={thangNay?.thay_doi_pct ?? null} />}
            />
            <OSo
              nhan="Khách còn nợ (R5)"
              giaTri={dinhDangTien(bc.r5_tong.tong_con_no)}
              phu={`${bc.r5_tong.so_khach.toLocaleString("vi-VN")} khách`}
            />
            <OSo nhan="Quá 6 tháng chưa quay lại (R3)" giaTri={`${bc.r3_tong.toLocaleString("vi-VN")} BN`} phu="Nên gọi mời tái khám" />
            <OSo
              nhan="Thuốc / vật tư sắp hết (R7)"
              giaTri={`${bc.r7_sap_het.length} mặt hàng`}
              phu={bc.r7_sap_het.length ? <span className="text-amber-800">⚠ Cần đặt thêm</span> : "Đủ hàng"}
            />
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <Muc ma="R1" tieuDe="Doanh thu theo bác sĩ" phu="Tính theo dòng dịch vụ bác sĩ thực hiện, sau giảm giá">
              {bc.r1_doanh_thu_bac_si.length === 0 ? (
                <Rong>Chưa có doanh thu.</Rong>
              ) : (
                <table className="bang">
                  <thead>
                    <tr>
                      <th>Bác sĩ</th>
                      <th className="text-right">Doanh thu</th>
                      <th className="text-right">Dịch vụ</th>
                      <th className="text-right">Bệnh nhân</th>
                    </tr>
                  </thead>
                  <tbody>
                    {bc.r1_doanh_thu_bac_si.map((r) => (
                      <tr key={r.bac_si_id}>
                        <td>{r.bac_si}</td>
                        <td className="text-right font-medium tabular-nums">{dinhDangTien(r.doanh_thu)}</td>
                        <td className="text-right tabular-nums">{r.so_dong_dich_vu}</td>
                        <td className="text-right tabular-nums">{r.so_benh_nhan}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </Muc>

            <Muc ma="R8" tieuDe="Doanh thu các tháng" phu="Theo hóa đơn đã lập (đã thu xem riêng)">
              <table className="bang">
                <thead>
                  <tr>
                    <th>Tháng</th>
                    <th className="text-right">Doanh thu</th>
                    <th className="text-right">Đã thu</th>
                    <th className="text-right">So tháng trước</th>
                  </tr>
                </thead>
                <tbody>
                  {[...bc.r8_doanh_thu_thang].reverse().map((r) => (
                    <tr key={r.thang}>
                      <td>{dinhDangThang(r.thang)}</td>
                      <td className="text-right tabular-nums">{dinhDangTien(r.doanh_thu)}</td>
                      <td className="text-right tabular-nums">{dinhDangTien(r.da_thu)}</td>
                      <td className="text-right tabular-nums">
                        {r.thay_doi_pct === null ? "—" : `${r.thay_doi_pct > 0 ? "+" : ""}${r.thay_doi_pct.toLocaleString("vi-VN")}%`}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Muc>

            <Muc ma="R2" tieuDe="Ghế & khung giờ trống nhiều nhất" phu="Chỉ tính các ngày đã qua trong tháng">
              {bc.r2_khung_trong.length === 0 ? (
                <Rong>Chưa có ngày nào đã qua trong tháng.</Rong>
              ) : (
                <table className="bang">
                  <thead>
                    <tr>
                      <th>Ghế</th>
                      <th>Khung</th>
                      <th className="text-right">Trống / mở</th>
                      <th className="text-right">Tỷ lệ trống</th>
                    </tr>
                  </thead>
                  <tbody>
                    {bc.r2_khung_trong.map((r) => (
                      <tr key={`${r.ghe}-${r.khung_gio}`}>
                        <td>{r.ghe}</td>
                        <td>{dinhDangGio(r.khung_gio)}</td>
                        <td className="text-right tabular-nums">
                          {r.so_khung_trong}/{r.so_khung_mo}
                        </td>
                        <td className="text-right tabular-nums">{r.ty_le_trong_pct.toLocaleString("vi-VN")}%</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </Muc>

            <Muc ma="R4" tieuDe="Việc hay bị hủy lịch & lý do" phu="Lịch hẹn trong tháng đã bị hủy">
              {bc.r4_huy_lich.length === 0 ? (
                <Rong>Không có lịch hủy.</Rong>
              ) : (
                <table className="bang">
                  <thead>
                    <tr>
                      <th>Việc</th>
                      <th>Lý do</th>
                      <th className="text-right">Số lần</th>
                    </tr>
                  </thead>
                  <tbody>
                    {bc.r4_huy_lich.map((r, i) => (
                      <tr key={i}>
                        <td>{r.dich_vu}</td>
                        <td>
                          {r.ly_do}
                          <div className="text-xs text-slate-500">{NHAN_BEN_HUY[r.ben_huy]}</div>
                        </td>
                        <td className="text-right tabular-nums">{r.so_lan_huy}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </Muc>

            <Muc ma="R6" tieuDe="Liệu trình đang dở">
              {bc.r6_lieu_trinh_dang_do.length === 0 ? (
                <Rong>Không có liệu trình đang dở.</Rong>
              ) : (
                <table className="bang">
                  <thead>
                    <tr>
                      <th>Liệu trình</th>
                      <th className="text-right">Còn buổi</th>
                      <th className="text-right">Còn nợ</th>
                    </tr>
                  </thead>
                  <tbody>
                    {bc.r6_lieu_trinh_dang_do.map((r) => (
                      <tr key={r.lieu_trinh_id}>
                        <td>
                          {r.ten}
                          <div className="text-xs text-slate-500">
                            {r.benh_nhan} · {r.bac_si_phu_trach}
                          </div>
                        </td>
                        <td className="text-right tabular-nums">
                          {r.so_buoi_con_lai}
                          <span className="text-slate-400">/{r.so_buoi_du_kien}</span>
                        </td>
                        <td className="text-right tabular-nums">{dinhDangTien(r.con_no)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </Muc>

            <Muc ma="R7" tieuDe="Thuốc / vật tư sắp hết" phu="Tồn kho ≤ ngưỡng cảnh báo">
              {bc.r7_sap_het.length === 0 ? (
                <Rong>Không có mặt hàng nào dưới ngưỡng.</Rong>
              ) : (
                <table className="bang">
                  <thead>
                    <tr>
                      <th>Mặt hàng</th>
                      <th className="text-right">Tồn</th>
                      <th className="text-right">Ngưỡng</th>
                    </tr>
                  </thead>
                  <tbody>
                    {bc.r7_sap_het.map((r) => (
                      <tr key={r.ma}>
                        <td>
                          {r.ten}
                          <div className="text-xs text-slate-500">{r.loai === "thuoc" ? "Thuốc" : "Vật tư"} · {r.ma}</div>
                        </td>
                        <td className="text-right font-medium tabular-nums">
                          {r.ton_kho.toLocaleString("vi-VN")} {r.don_vi_tinh}
                        </td>
                        <td className="text-right tabular-nums">{r.nguong_canh_bao.toLocaleString("vi-VN")}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </Muc>

            <Muc ma="R5" tieuDe="Công nợ theo khách" phu={`${bc.r5_tong.so_khach} khách — hiện 100 khách nợ nhiều nhất`}>
              <table className="bang">
                <thead>
                  <tr>
                    <th>Bệnh nhân</th>
                    <th className="text-right">Còn nợ</th>
                    <th>Nợ từ</th>
                  </tr>
                </thead>
                <tbody>
                  {bc.r5_cong_no.map((r) => (
                    <tr key={r.benh_nhan_id}>
                      <td>
                        <Link href={`/benh-nhan/${r.benh_nhan_id}`} className="text-teal-800 hover:underline">
                          {r.ho_ten}
                        </Link>
                        <div className="text-xs text-slate-500">
                          {r.so_dien_thoai} · {r.so_hoa_don_con_no} hóa đơn
                        </div>
                      </td>
                      <td className="text-right font-medium tabular-nums">{dinhDangTien(r.tong_con_no)}</td>
                      <td className="whitespace-nowrap">{dinhDangNgay(r.no_tu_ngay)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Muc>

            <Muc ma="R3" tieuDe="Bệnh nhân quá 6 tháng chưa quay lại" phu={`${bc.r3_tong} bệnh nhân — tính cả hồ sơ giấy đã số hóa`}>
              <table className="bang">
                <thead>
                  <tr>
                    <th>Bệnh nhân</th>
                    <th>Lần khám cuối</th>
                    <th className="text-right">Số ngày</th>
                  </tr>
                </thead>
                <tbody>
                  {bc.r3_lau_chua_quay_lai.map((r) => (
                    <tr key={r.benh_nhan_id}>
                      <td>
                        <Link href={`/benh-nhan/${r.benh_nhan_id}`} className="text-teal-800 hover:underline">
                          {r.ho_ten}
                        </Link>
                        <div className="text-xs text-slate-500">{r.so_dien_thoai}</div>
                      </td>
                      <td>{dinhDangNgay(r.lan_kham_cuoi)}</td>
                      <td className="text-right tabular-nums">{r.so_ngay}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Muc>
          </div>
        </div>
      )}
    </>
  );
}
