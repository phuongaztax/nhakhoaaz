"use client";

import {
  dinhDangSo,
  dinhDangThoiDiem,
  dinhDangTien,
  type LieuTrinh,
  NHAN_GIOI_TINH,
  NHAN_PHAM_VI,
  PHAM_VI_DIEU_TRI,
  type PhamViDieuTri,
  type PhieuChiTiet,
} from "@nhakhoa/shared";
import Link from "next/link";
import { useParams } from "next/navigation";
import { type FormEvent, useState } from "react";
import { ChonRang } from "@/components/chon-rang";
import { HopThoaiDatLich } from "@/components/dat-lich";
import { coQuyen, useNguoiDung } from "@/components/khung-ung-dung";
import { useThongBao } from "@/components/thong-bao";
import { DangTai, HopThoai, KhungLoi, Nhan, Nut, Rong, TieuDeTrang, Truong } from "@/components/ui";
import { goiApi, useApi } from "@/lib/api";
import { useDanhMuc } from "@/lib/danh-muc";

const LIEU_DUNG_MAU = [
  "Uống 1 viên x 3 lần/ngày sau ăn, 5–7 ngày",
  "Uống 1 viên x 2 lần/ngày sau ăn, 5 ngày",
  "Uống 1 viên khi đau, cách nhau ít nhất 6 giờ",
  "Súc miệng 10 ml x 2 lần/ngày, không nuốt",
  "Bôi lên vết loét 3 lần/ngày",
];

export function PhieuDieuTri() {
  const { id } = useParams<{ id: string }>();
  const nd = useNguoiDung();
  const tb = useThongBao();
  const { data: p, error, isLoading, mutate } = useApi<PhieuChiTiet>(`/phieu/${id}`);
  const [lyDoSua, setLyDoSua] = useState("");
  const [henTaiKham, setHenTaiKham] = useState(false);
  const [dangXuLy, setDangXuLy] = useState<string | null>(null);

  if (error) return <KhungLoi loi={error} thuLai={() => mutate()} />;
  if (isLoading || !p) return <DangTai />;

  const laBacSi = coQuyen(nd, "bac_si");
  const daHoanTat = !!p.hoan_tat_luc;
  const duocSua = laBacSi && (!daHoanTat || lyDoSua.trim().length > 0);
  const lyDo = daHoanTat ? lyDoSua.trim() : undefined;

  /** Gọi API thay đổi phiếu → cập nhật bằng phiếu mới trả về */
  const thayDoi = async (ten: string, fn: () => Promise<PhieuChiTiet>, thongBao?: string) => {
    setDangXuLy(ten);
    try {
      const moi = await fn();
      await mutate(moi, { revalidate: false });
      if (thongBao) tb.thanhCong(thongBao);
      return true;
    } catch (e) {
      tb.loi(e);
      return false;
    } finally {
      setDangXuLy(null);
    }
  };

  const qLyDo = lyDo ? `?ly_do_sua=${encodeURIComponent(lyDo)}` : "";

  return (
    <>
      <TieuDeTrang
        tieuDe="Phiếu điều trị"
        phu={
          <span className="flex flex-wrap items-center gap-2">
            {dinhDangThoiDiem(p.thoi_gian_kham)} · {p.ghe_ten} · BS {p.bac_si_chinh_ten}
            {daHoanTat ? (
              <Nhan mau="bg-emerald-50 text-emerald-800 ring-emerald-200">Đã hoàn tất · phiên bản {p.phien_ban}</Nhan>
            ) : (
              <Nhan mau="bg-amber-50 text-amber-800 ring-amber-200">Đang khám (nháp)</Nhan>
            )}
          </span>
        }
        hanhDong={
          <>
            {laBacSi && (
              <Nut kieu="phu" onClick={() => setHenTaiKham(true)}>
                Hẹn tái khám
              </Nut>
            )}
            {laBacSi && !daHoanTat && (
              <Nut
                onClick={() => thayDoi("hoan-tat", () => goiApi(`/phieu/${p.id}/hoan-tat`, "POST"), "Đã hoàn tất phiếu — lễ tân có thể lập hóa đơn")}
                dangXuLy={dangXuLy === "hoan-tat"}
                disabled={p.dong.length === 0}
                title={p.dong.length === 0 ? "Thêm ít nhất một dịch vụ" : undefined}
              >
                Hoàn tất phiếu
              </Nut>
            )}
            {coQuyen(nd, "le_tan") && p.hoa_don_id && (
              <Link href={`/hoa-don/${p.hoa_don_id}`} className="rounded-lg bg-teal-700 px-3.5 py-2 text-sm font-medium text-white hover:bg-teal-800">
                Xem hóa đơn
              </Link>
            )}
          </>
        }
      />

      {/* Bệnh nhân + cảnh báo */}
      <section className="the mb-4 flex flex-wrap items-start justify-between gap-3 p-4">
        <div>
          <Link href={`/benh-nhan/${p.benh_nhan.id}`} className="text-base font-semibold text-teal-800 hover:underline">
            {p.benh_nhan.ho_ten}
          </Link>
          <div className="text-sm text-slate-500">
            {p.benh_nhan.ma_benh_nhan} · {p.benh_nhan.nam_sinh}
            {p.benh_nhan.gioi_tinh && ` · ${NHAN_GIOI_TINH[p.benh_nhan.gioi_tinh]}`} · {p.benh_nhan.so_dien_thoai}
          </div>
          <div className="mt-1 text-sm text-slate-600">
            Bác sĩ: {p.bac_si.map((b) => `${b.ho_ten}${b.vai_tro === "cung_lam" ? " (cùng làm)" : ""}`).join(", ")}
          </div>
        </div>
        {(p.benh_nhan.di_ung || p.benh_nhan.tien_su_benh) && (
          <div role="alert" className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-800 ring-1 ring-rose-200">
            {p.benh_nhan.di_ung && <div><b>Dị ứng:</b> {p.benh_nhan.di_ung}</div>}
            {p.benh_nhan.tien_su_benh && <div><b>Tiền sử:</b> {p.benh_nhan.tien_su_benh}</div>}
          </div>
        )}
      </section>

      {laBacSi && daHoanTat && (
        <div className="mb-4 rounded-xl border border-amber-200 bg-amber-50 p-3">
          <Truong
            nhan="Phiếu đã hoàn tất — nhập lý do để sửa"
            goiY="Mỗi lần sửa phiếu đã hoàn tất đều được lưu lại người sửa, thời điểm và nội dung cũ."
          >
            {(idTruong) => (
              <input
                id={idTruong}
                className="o-nhap"
                value={lyDoSua}
                onChange={(e) => setLyDoSua(e.target.value)}
                placeholder="VD: ghi nhầm số răng"
              />
            )}
          </Truong>
        </div>
      )}
      {p.hoa_don_id && (
        <p className="mb-4 rounded-lg bg-slate-100 px-3 py-2 text-sm text-slate-700">
          Phiếu đã lập hóa đơn — dịch vụ và thuốc tính tiền không đổi được nữa (hóa đơn giữ nguyên giá lúc lập).
        </p>
      )}

      <div className="grid gap-4 lg:grid-cols-[1fr_22rem]">
        <div className="flex flex-col gap-4">
          <ChanDoan key={`${p.chan_doan}|${p.ghi_chu}`} p={p} duocSua={duocSua} dangXuLy={dangXuLy === "chan-doan"} luu={(chan_doan, ghi_chu) =>
            thayDoi("chan-doan", () => goiApi(`/phieu/${p.id}`, "PATCH", { chan_doan, ghi_chu, ly_do_sua: lyDo }), "Đã lưu")
          } />

          {/* Dịch vụ đã làm */}
          <section className="the">
            <h2 className="border-b border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700">Việc đã làm ({p.dong.length})</h2>
            {p.dong.length === 0 ? (
              <Rong>Chưa ghi dịch vụ nào.</Rong>
            ) : (
              <div className="overflow-x-auto">
                <table className="bang">
                  <thead>
                    <tr>
                      <th>Dịch vụ</th>
                      <th>Răng / phạm vi</th>
                      <th>Bác sĩ</th>
                      <th className="w-10" />
                    </tr>
                  </thead>
                  <tbody>
                    {p.dong.map((d) => (
                      <tr key={d.id}>
                        <td>
                          {d.dich_vu_ten}
                          {d.so_luong > 1 && <span className="text-slate-500"> × {d.so_luong}</span>}
                          {d.lieu_trinh_ten && (
                            <div className="text-xs text-teal-700">
                              {d.lieu_trinh_ten} — buổi {d.buoi_thu}
                            </div>
                          )}
                          {d.ghi_chu && <div className="text-xs text-slate-500">{d.ghi_chu}</div>}
                        </td>
                        <td>{d.so_rang ? <b>Răng {d.so_rang}</b> : NHAN_PHAM_VI[d.pham_vi]}</td>
                        <td>{d.bac_si_ten}</td>
                        <td>
                          {duocSua && (
                            <button
                              type="button"
                              className="text-xs text-rose-600 hover:underline"
                              onClick={() => thayDoi("xoa", () => goiApi(`/phieu/${p.id}/dong/${d.id}${qLyDo}`, "DELETE"), "Đã xóa dòng")}
                            >
                              Xóa
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            {duocSua && (
              <FormThemDong
                p={p}
                macDinhBacSi={nd.vai_tro === "bac_si" ? nd.id : p.bac_si_chinh_id}
                dangXuLy={dangXuLy === "dong"}
                them={(body) => thayDoi("dong", () => goiApi(`/phieu/${p.id}/dong`, "POST", { ...body, ly_do_sua: lyDo }), "Đã thêm")}
                lieuTrinhMoi={() => mutate()}
              />
            )}
          </section>
        </div>

        <div className="flex flex-col gap-4">
          {/* Đơn thuốc */}
          <section className="the">
            <h2 className="border-b border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700">Đơn thuốc ({p.thuoc.length})</h2>
            {p.thuoc.length === 0 ? (
              <Rong>Không kê thuốc.</Rong>
            ) : (
              <ul className="divide-y divide-slate-100 text-sm">
                {p.thuoc.map((t) => (
                  <li key={t.id} className="flex gap-2 px-4 py-2">
                    <div className="flex-1">
                      <div className="font-medium">
                        {t.ten} × {t.so_luong} {t.don_vi_tinh}
                      </div>
                      <div className="text-slate-500">{t.lieu_dung}</div>
                    </div>
                    {duocSua && (
                      <button
                        type="button"
                        className="self-start text-xs text-rose-600 hover:underline"
                        onClick={() => thayDoi("xoa", () => goiApi(`/phieu/${p.id}/thuoc/${t.id}${qLyDo}`, "DELETE"), "Đã xóa thuốc")}
                      >
                        Xóa
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            )}
            {duocSua && (
              <FormThemThuoc
                dangXuLy={dangXuLy === "thuoc"}
                them={(body) => thayDoi("thuoc", () => goiApi(`/phieu/${p.id}/thuoc`, "POST", { ...body, ly_do_sua: lyDo }), "Đã kê thuốc")}
              />
            )}
          </section>

          {(p.vat_tu.length > 0 || duocSua) && (
            <section className="the overflow-hidden text-sm">
              <h2 className="px-4 pt-4 pb-1 font-semibold text-slate-700">Vật tư đã dùng</h2>
              <p className="px-4 pb-2 text-xs text-slate-500">
                Tự trừ kho theo định mức của dịch vụ; ghi thêm nếu dùng nhiều hơn, bỏ dòng nếu thực tế không dùng.
              </p>
              {p.vat_tu.length > 0 && (
                <ul className="divide-y divide-slate-100 border-t border-slate-100">
                  {p.vat_tu.map((v) => (
                    <li key={v.id} className="flex items-start gap-2 px-4 py-2">
                      <div className="min-w-0 flex-1">
                        <div className="font-medium text-slate-800">
                          {v.ten} × {dinhDangSo(v.so_luong)} {v.don_vi_tinh}
                        </div>
                        <div className="text-xs text-slate-500">
                          {v.tu_dinh_muc ? `Định mức · ${v.dich_vu_ten ?? ""}` : "Dùng thêm"}
                        </div>
                      </div>
                      {duocSua && (
                        <button
                          type="button"
                          className="text-xs text-rose-600 hover:underline"
                          onClick={() => thayDoi("xoa", () => goiApi(`/phieu/${p.id}/vat-tu/${v.id}${qLyDo}`, "DELETE"), "Đã bỏ vật tư, hoàn lại kho")}
                        >
                          Bỏ
                        </button>
                      )}
                    </li>
                  ))}
                </ul>
              )}
              {duocSua && (
                <FormThemVatTu
                  dangXuLy={dangXuLy === "vat-tu"}
                  them={(body) => thayDoi("vat-tu", () => goiApi(`/phieu/${p.id}/vat-tu`, "POST", { ...body, ly_do_sua: lyDo }), "Đã ghi vật tư")}
                />
              )}
            </section>
          )}

          {p.lich_su_sua.length > 0 && (
            <section className="the p-4 text-sm">
              <h2 className="mb-2 font-semibold text-slate-700">Lịch sử sửa phiếu</h2>
              <ol className="flex flex-col gap-1.5 text-slate-600">
                {p.lich_su_sua.map((l) => (
                  <li key={l.phien_ban}>
                    <b>{l.sua_boi_ten}</b> · {dinhDangThoiDiem(l.sua_luc)}
                    <div className="text-slate-500">{l.ly_do_sua}</div>
                  </li>
                ))}
              </ol>
            </section>
          )}
        </div>
      </div>

      {henTaiKham && (
        <HopThoaiDatLich
          mo
          dong={() => setHenTaiKham(false)}
          benhNhan={{
            id: p.benh_nhan.id,
            ho_ten: p.benh_nhan.ho_ten,
            nam_sinh: p.benh_nhan.nam_sinh,
            ma_benh_nhan: p.benh_nhan.ma_benh_nhan,
          }}
          bacSiCoDinh={
            nd.vai_tro === "bac_si"
              ? { id: nd.id, ho_ten: nd.ho_ten }
              : { id: p.bac_si_chinh_id, ho_ten: p.bac_si_chinh_ten }
          }
          lieuTrinhId={p.dong.find((d) => d.lieu_trinh_id)?.lieu_trinh_id ?? undefined}
        />
      )}
    </>
  );
}

// ---------------------------------------------------------------------
function ChanDoan({
  p,
  duocSua,
  dangXuLy,
  luu,
}: {
  p: PhieuChiTiet;
  duocSua: boolean;
  dangXuLy: boolean;
  luu: (chanDoan: string, ghiChu: string) => Promise<boolean>;
}) {
  const [chanDoan, setChanDoan] = useState(p.chan_doan ?? "");
  const [ghiChu, setGhiChu] = useState(p.ghi_chu ?? "");
  const thayDoi = chanDoan !== (p.chan_doan ?? "") || ghiChu !== (p.ghi_chu ?? "");

  return (
    <section className="the grid gap-3 p-4 sm:grid-cols-2">
      <Truong nhan="Chẩn đoán">
        {(id) => <textarea id={id} rows={2} className="o-nhap" value={chanDoan} onChange={(e) => setChanDoan(e.target.value)} disabled={!duocSua} />}
      </Truong>
      <Truong nhan="Ghi chú">
        {(id) => <textarea id={id} rows={2} className="o-nhap" value={ghiChu} onChange={(e) => setGhiChu(e.target.value)} disabled={!duocSua} />}
      </Truong>
      {duocSua && thayDoi && (
        <div className="flex justify-end sm:col-span-2">
          <Nut nho onClick={() => luu(chanDoan, ghiChu)} dangXuLy={dangXuLy}>
            Lưu chẩn đoán
          </Nut>
        </div>
      )}
    </section>
  );
}

// ---------------------------------------------------------------------
// Thêm dòng dịch vụ (UC13), gắn liệu trình (UC15)
// ---------------------------------------------------------------------
function FormThemDong({
  p,
  macDinhBacSi,
  dangXuLy,
  them,
  lieuTrinhMoi,
}: {
  p: PhieuChiTiet;
  macDinhBacSi: number;
  dangXuLy: boolean;
  them: (body: Record<string, unknown>) => Promise<boolean>;
  lieuTrinhMoi: () => void;
}) {
  const { data: dm } = useDanhMuc();
  const tb = useThongBao();
  const [dichVuId, setDichVuId] = useState("");
  const [phamVi, setPhamVi] = useState<PhamViDieuTri>("toan_ham");
  const [soRang, setSoRang] = useState<number | undefined>();
  const [bacSiId, setBacSiId] = useState(String(macDinhBacSi));
  const [lieuTrinhId, setLieuTrinhId] = useState("");
  const [ghiChu, setGhiChu] = useState("");
  const [taoLt, setTaoLt] = useState(false);

  const dv = dm?.dich_vu.find((d) => d.id === Number(dichVuId));
  const laTre = new Date().getFullYear() - p.benh_nhan.nam_sinh < 12;
  const ltPhuHop = p.lieu_trinh_mo;

  const gui = async (e: FormEvent) => {
    e.preventDefault();
    if (!dv) return;
    const ok = await them({
      dich_vu_id: dv.id,
      pham_vi: dv.theo_rang ? "rang" : phamVi,
      so_rang: dv.theo_rang ? soRang : undefined,
      bac_si_thuc_hien_id: Number(bacSiId),
      lieu_trinh_id: lieuTrinhId ? Number(lieuTrinhId) : undefined,
      ghi_chu: ghiChu || undefined,
    });
    if (ok) {
      setSoRang(undefined);
      setGhiChu("");
    }
  };

  return (
    <form onSubmit={gui} className="flex flex-col gap-3 border-t border-slate-200 bg-slate-50/60 p-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <Truong nhan="Dịch vụ">
          {(id) => (
            <select
              id={id}
              className="o-nhap"
              value={dichVuId}
              onChange={(e) => {
                setDichVuId(e.target.value);
                setSoRang(undefined);
                const moi = dm?.dich_vu.find((d) => d.id === Number(e.target.value));
                if (moi?.la_goi_lieu_trinh && ltPhuHop.length === 1) setLieuTrinhId(String(ltPhuHop[0].id));
              }}
            >
              <option value="">— Chọn dịch vụ —</option>
              <optgroup label="Dịch vụ">
                {dm?.dich_vu.filter((d) => !d.la_goi_lieu_trinh).map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.ten} — {dinhDangTien(d.don_gia)}
                  </option>
                ))}
              </optgroup>
              <optgroup label="Gói liệu trình">
                {dm?.dich_vu.filter((d) => d.la_goi_lieu_trinh).map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.ten}
                  </option>
                ))}
              </optgroup>
            </select>
          )}
        </Truong>
        <Truong nhan="Bác sĩ thực hiện" goiY="Doanh thu dòng này tính cho bác sĩ thực hiện">
          {(id) => (
            <select id={id} className="o-nhap" value={bacSiId} onChange={(e) => setBacSiId(e.target.value)}>
              {dm?.bac_si.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.ho_ten}
                </option>
              ))}
            </select>
          )}
        </Truong>
      </div>

      {dv && (dv.theo_rang ? (
        <div>
          <div className="mb-1 text-sm font-medium text-slate-700">
            Số răng {soRang ? <b className="text-teal-800">— răng {soRang}</b> : <span className="text-rose-600">*</span>}
          </div>
          <ChonRang giaTri={soRang} doi={setSoRang} macDinhRangSua={laTre} />
        </div>
      ) : (
        <Truong nhan="Phạm vi">
          {(id) => (
            <select id={id} className="o-nhap" value={phamVi} onChange={(e) => setPhamVi(e.target.value as PhamViDieuTri)}>
              {PHAM_VI_DIEU_TRI.filter((x) => x !== "rang").map((x) => (
                <option key={x} value={x}>
                  {NHAN_PHAM_VI[x]}
                </option>
              ))}
            </select>
          )}
        </Truong>
      ))}

      {dv && (ltPhuHop.length > 0 || dv.la_goi_lieu_trinh) && (
        <div className="flex flex-wrap items-end gap-2">
          <Truong nhan="Thuộc liệu trình" className="min-w-60 flex-1" batBuoc={dv.la_goi_lieu_trinh}>
            {(id) => (
              <select id={id} className="o-nhap" value={lieuTrinhId} onChange={(e) => setLieuTrinhId(e.target.value)}>
                <option value="">{dv.la_goi_lieu_trinh ? "— Chọn liệu trình —" : "Không (tính tiền riêng)"}</option>
                {ltPhuHop.map((lt) => (
                  <option key={lt.id} value={lt.id}>
                    {lt.ten} — đã làm {lt.so_buoi_da_lam}/{lt.so_buoi_du_kien} buổi
                  </option>
                ))}
              </select>
            )}
          </Truong>
          {dv.la_goi_lieu_trinh && (
            <Nut kieu="phu" onClick={() => setTaoLt(true)}>
              + Tạo liệu trình
            </Nut>
          )}
        </div>
      )}

      <Truong nhan="Ghi chú dòng">
        {(id) => <input id={id} className="o-nhap" value={ghiChu} onChange={(e) => setGhiChu(e.target.value)} />}
      </Truong>
      <div className="flex justify-end">
        <Nut
          type="submit"
          dangXuLy={dangXuLy}
          disabled={!dv || (dv.theo_rang && !soRang) || (dv.la_goi_lieu_trinh && !lieuTrinhId)}
        >
          Thêm vào phiếu
        </Nut>
      </div>

      {taoLt && dv && (
        <HopThoaiTaoLieuTrinh
          benhNhanId={p.benh_nhan.id}
          dv={dv}
          bacSiId={Number(bacSiId)}
          dong={() => setTaoLt(false)}
          xong={(lt) => {
            tb.thanhCong(`Đã tạo liệu trình "${lt.ten}" và hóa đơn trọn gói`);
            setTaoLt(false);
            setLieuTrinhId(String(lt.id));
            lieuTrinhMoi();
          }}
        />
      )}
    </form>
  );
}

function HopThoaiTaoLieuTrinh({
  benhNhanId,
  dv,
  bacSiId,
  dong,
  xong,
}: {
  benhNhanId: number;
  dv: { id: number; ten: string; don_gia: number | null; so_buoi_mac_dinh: number | null };
  bacSiId: number;
  dong: () => void;
  xong: (lt: LieuTrinh) => void;
}) {
  const tb = useThongBao();
  const [ten, setTen] = useState(dv.ten.replace(/\s*\(.*\)\s*$/, ""));
  const [tongGia, setTongGia] = useState(String(dv.don_gia ?? ""));
  const [soBuoi, setSoBuoi] = useState(String(dv.so_buoi_mac_dinh ?? ""));
  const [dangGui, setDangGui] = useState(false);

  const gui = async () => {
    setDangGui(true);
    try {
      xong(
        await goiApi<LieuTrinh>("/lieu-trinh", "POST", {
          benh_nhan_id: benhNhanId,
          dich_vu_id: dv.id,
          bac_si_phu_trach_id: bacSiId,
          ten,
          tong_gia: Number(tongGia),
          so_buoi_du_kien: Number(soBuoi),
        }),
      );
    } catch (e) {
      tb.loi(e);
    } finally {
      setDangGui(false);
    }
  };

  return (
    <HopThoai mo dong={dong} tieuDe="Tạo liệu trình">
      <div className="flex flex-col gap-3">
        <Truong nhan="Tên liệu trình" batBuoc>
          {(id) => <input id={id} className="o-nhap" value={ten} onChange={(e) => setTen(e.target.value)} />}
        </Truong>
        <div className="grid grid-cols-2 gap-3">
          <Truong nhan="Giá trọn gói (đ)" batBuoc goiY={tongGia ? dinhDangTien(Number(tongGia)) : undefined}>
            {(id) => <input id={id} inputMode="numeric" className="o-nhap" value={tongGia} onChange={(e) => setTongGia(e.target.value.replace(/\D/g, ""))} />}
          </Truong>
          <Truong nhan="Số buổi dự kiến" batBuoc>
            {(id) => <input id={id} inputMode="numeric" className="o-nhap" value={soBuoi} onChange={(e) => setSoBuoi(e.target.value.replace(/\D/g, ""))} />}
          </Truong>
        </div>
        <p className="text-xs text-slate-500">
          Giá chốt lúc tạo; hệ thống lập luôn một hóa đơn cho cả liệu trình, khách trả theo đợt.
        </p>
        <div className="flex justify-end gap-2">
          <Nut kieu="phu" onClick={dong}>
            Hủy
          </Nut>
          <Nut onClick={gui} dangXuLy={dangGui} disabled={!ten || !tongGia || !soBuoi}>
            Tạo liệu trình
          </Nut>
        </div>
      </div>
    </HopThoai>
  );
}

// ---------------------------------------------------------------------
// Kê thuốc (UC14)
// ---------------------------------------------------------------------
/** UC16 — vật tư dùng thêm ngoài định mức */
function FormThemVatTu({ dangXuLy, them }: { dangXuLy: boolean; them: (body: Record<string, unknown>) => Promise<boolean> }) {
  const { data: dm } = useDanhMuc();
  const [vatTuId, setVatTuId] = useState("");
  const [soLuong, setSoLuong] = useState("1");
  const vt = dm?.vat_tu.find((t) => t.id === Number(vatTuId));

  const gui = async (e: FormEvent) => {
    e.preventDefault();
    const ok = await them({ mat_hang_id: Number(vatTuId), so_luong: Number(soLuong) });
    if (ok) {
      setVatTuId("");
      setSoLuong("1");
    }
  };

  return (
    <form onSubmit={gui} className="flex flex-wrap items-end gap-2 border-t border-slate-200 bg-slate-50/60 p-4">
      <Truong nhan="Vật tư" className="min-w-40 flex-[2]" goiY={vt ? `Tồn kho: ${dinhDangSo(vt.ton_kho)} ${vt.don_vi_tinh}` : undefined}>
        {(id) => (
          <select id={id} className="o-nhap" value={vatTuId} onChange={(e) => setVatTuId(e.target.value)}>
            <option value="">— Chọn vật tư —</option>
            {dm?.vat_tu.map((t) => (
              <option key={t.id} value={t.id}>
                {t.ten}
              </option>
            ))}
          </select>
        )}
      </Truong>
      <Truong nhan={`Số lượng${vt ? ` (${vt.don_vi_tinh})` : ""}`} className="min-w-24 flex-1">
        {(id) => <input id={id} inputMode="decimal" className="o-nhap" value={soLuong} onChange={(e) => setSoLuong(e.target.value.replace(/[^\d.]/g, ""))} />}
      </Truong>
      <Nut type="submit" kieu="phu" dangXuLy={dangXuLy} disabled={!vatTuId || !Number(soLuong)}>
        Ghi vật tư
      </Nut>
    </form>
  );
}

function FormThemThuoc({ dangXuLy, them }: { dangXuLy: boolean; them: (body: Record<string, unknown>) => Promise<boolean> }) {
  const { data: dm } = useDanhMuc();
  const [thuocId, setThuocId] = useState("");
  const [lieuDung, setLieuDung] = useState("");
  const [soLuong, setSoLuong] = useState("");
  const thuoc = dm?.thuoc.find((t) => t.id === Number(thuocId));

  const gui = async (e: FormEvent) => {
    e.preventDefault();
    const ok = await them({ mat_hang_id: Number(thuocId), lieu_dung: lieuDung, so_luong: Number(soLuong) });
    if (ok) {
      setThuocId("");
      setLieuDung("");
      setSoLuong("");
    }
  };

  return (
    <form onSubmit={gui} className="flex flex-col gap-3 border-t border-slate-200 bg-slate-50/60 p-4">
      <Truong nhan="Thuốc" goiY={thuoc ? `Tồn kho: ${thuoc.ton_kho} ${thuoc.don_vi_tinh} · ${dinhDangTien(thuoc.gia_ban)}/${thuoc.don_vi_tinh}` : undefined}>
        {(id) => (
          <select id={id} className="o-nhap" value={thuocId} onChange={(e) => setThuocId(e.target.value)}>
            <option value="">— Chọn thuốc —</option>
            {dm?.thuoc.map((t) => (
              <option key={t.id} value={t.id}>
                {t.ten}
              </option>
            ))}
          </select>
        )}
      </Truong>
      <Truong nhan="Liều dùng">
        {(id) => (
          <>
            <input id={id} list="lieu-dung-mau" className="o-nhap" value={lieuDung} onChange={(e) => setLieuDung(e.target.value)} />
            <datalist id="lieu-dung-mau">
              {LIEU_DUNG_MAU.map((l) => (
                <option key={l} value={l} />
              ))}
            </datalist>
          </>
        )}
      </Truong>
      <div className="flex items-end gap-2">
        <Truong nhan={`Số lượng${thuoc ? ` (${thuoc.don_vi_tinh})` : ""}`} className="flex-1">
          {(id) => <input id={id} inputMode="decimal" className="o-nhap" value={soLuong} onChange={(e) => setSoLuong(e.target.value.replace(/[^\d.]/g, ""))} />}
        </Truong>
        <Nut type="submit" dangXuLy={dangXuLy} disabled={!thuocId || !lieuDung.trim() || !Number(soLuong)}>
          Kê thuốc
        </Nut>
      </div>
    </form>
  );
}
