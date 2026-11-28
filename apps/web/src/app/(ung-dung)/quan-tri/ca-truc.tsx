"use client";

import {
  type CaTruc,
  caTrucSchema,
  congNgay,
  dauTuan,
  dinhDangGio,
  dinhDangNgay,
  homNay,
  NHAN_VAI_TRO,
  type NhanVien,
} from "@nhakhoa/shared";
import { type FormEvent, useState } from "react";
import { useThongBao } from "@/components/thong-bao";
import { DangTai, HopThoai, KhungLoi, Nut, Truong } from "@/components/ui";
import { goiApi, loiTheoTruong, useApi } from "@/lib/api";
import { useDanhMuc } from "@/lib/danh-muc";

type DangSua = { ca: CaTruc | null; nhanVienId: number; ngay: string };
const THU_NGAN = ["CN", "T2", "T3", "T4", "T5", "T6", "T7"];

/** UC25 — xếp ca trực theo tuần (GĐ-06). Lịch hẹn chỉ đặt được trong ca bác sĩ. */
export function XepCaTruc() {
  const tb = useThongBao();
  const [tuan, setTuan] = useState(() => dauTuan(homNay()));
  const [dangSua, setDangSua] = useState<DangSua | null>(null);
  const [dangChep, setDangChep] = useState(false);
  const den = congNgay(tuan, 6);
  const ca = useApi<CaTruc[]>(`/ca-truc?tu=${tuan}&den=${den}`);
  const nv = useApi<NhanVien[]>("/nhan-vien");
  const ngayTuan = Array.from({ length: 7 }, (_, i) => congNgay(tuan, i));
  const homNayStr = homNay();

  if (ca.error || nv.error) return <KhungLoi loi={ca.error ?? nv.error} thuLai={() => (ca.mutate(), nv.mutate())} />;
  if (!ca.data || !nv.data) return <DangTai />;
  const nhanVien = nv.data.filter((n) => n.dang_lam_viec);

  const saoChep = async () => {
    setDangChep(true);
    try {
      const kq = await goiApi<{ da_them: number; bo_qua: number }>("/ca-truc/sao-chep", "POST", {
        tuan_nguon: congNgay(tuan, -7),
        tuan_dich: tuan,
      });
      tb.thanhCong(`Đã chép ${kq.da_them} ca từ tuần trước${kq.bo_qua ? ` (bỏ qua ${kq.bo_qua} ca trùng/ngày đã qua/ngày nghỉ)` : ""}`);
      ca.mutate();
    } catch (e) {
      tb.loi(e);
    } finally {
      setDangChep(false);
    }
  };

  return (
    <>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <Nut kieu="phu" nho onClick={() => setTuan(congNgay(tuan, -7))} aria-label="Tuần trước">
          ‹
        </Nut>
        <span className="min-w-44 text-center text-sm font-medium text-slate-800">
          {dinhDangNgay(tuan)} – {dinhDangNgay(den)}
        </span>
        <Nut kieu="phu" nho onClick={() => setTuan(congNgay(tuan, 7))} aria-label="Tuần sau">
          ›
        </Nut>
        <Nut kieu="nhat" nho onClick={() => setTuan(dauTuan(homNay()))}>
          Tuần này
        </Nut>
        <span className="flex-1" />
        <Nut kieu="phu" nho dangXuLy={dangChep} disabled={den < homNayStr} onClick={saoChep}>
          Chép ca tuần trước sang tuần này
        </Nut>
      </div>
      <div className="the overflow-x-auto">
        <table className="bang min-w-[720px] table-fixed">
          <thead>
            <tr>
              <th className="w-36">Nhân viên</th>
              {ngayTuan.map((n) => (
                <th key={n} className={`text-center ${n === homNayStr ? "bg-teal-50 text-teal-900" : ""}`}>
                  {THU_NGAN[new Date(`${n}T00:00:00Z`).getUTCDay()]}
                  <div className="font-normal text-slate-500">{n.slice(8)}/{n.slice(5, 7)}</div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {nhanVien.map((n) => (
              <tr key={n.id}>
                <td>
                  <div className="truncate font-medium text-slate-900">{n.ho_ten}</div>
                  <div className="text-xs text-slate-500">
                    {NHAN_VAI_TRO[n.vai_tro]}
                    {n.la_ban_thoi_gian && " · bán TG"}
                  </div>
                </td>
                {ngayTuan.map((ngay) => {
                  const cacCa = ca.data!.filter((c) => c.nhan_vien_id === n.id && c.ngay === ngay);
                  const daQua = ngay < homNayStr;
                  return (
                    <td key={ngay} className={`align-top ${ngay === homNayStr ? "bg-teal-50/40" : ""}`}>
                      <div className="flex flex-col gap-1">
                        {cacCa.map((c) => (
                          <button
                            key={c.id}
                            type="button"
                            disabled={daQua}
                            onClick={() => setDangSua({ ca: c, nhanVienId: n.id, ngay })}
                            title={c.ghi_chu ?? undefined}
                            className={`rounded-md px-1.5 py-1 text-left text-xs ring-1 ring-inset ${
                              n.vai_tro === "bac_si" ? "bg-teal-50 text-teal-900 ring-teal-200" : "bg-slate-100 text-slate-700 ring-slate-200"
                            } ${daQua ? "cursor-default opacity-70" : "hover:ring-teal-500"}`}
                          >
                            {dinhDangGio(c.gio_bat_dau)}–{dinhDangGio(c.gio_ket_thuc)}
                            {c.so_lich_hen > 0 && <div className="text-[11px] opacity-80">{c.so_lich_hen} lịch</div>}
                          </button>
                        ))}
                        {!daQua && (
                          <button
                            type="button"
                            onClick={() => setDangSua({ ca: null, nhanVienId: n.id, ngay })}
                            className="rounded-md border border-dashed border-slate-300 py-0.5 text-xs text-slate-500 hover:border-teal-500 hover:text-teal-800"
                            aria-label={`Thêm ca cho ${n.ho_ten} ngày ${dinhDangNgay(ngay)}`}
                          >
                            +
                          </button>
                        )}
                      </div>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-2 text-xs text-slate-500">
        Ca bác sĩ quyết định khung đặt được lịch hẹn. Không xóa/thu hẹp được ca đang có lịch hẹn — đổi hoặc hủy lịch trước.
      </p>
      {dangSua && (
        <HopThoaiCa
          dangSua={dangSua}
          nhanVien={nhanVien}
          dong={() => setDangSua(null)}
          xong={() => ca.mutate()}
        />
      )}
    </>
  );
}

function HopThoaiCa({
  dangSua,
  nhanVien,
  dong,
  xong,
}: {
  dangSua: DangSua;
  nhanVien: NhanVien[];
  dong: () => void;
  xong: () => void;
}) {
  const tb = useThongBao();
  const { data: dm } = useDanhMuc();
  const { ca } = dangSua;
  const [gt, setGt] = useState({
    nhan_vien_id: String(ca?.nhan_vien_id ?? dangSua.nhanVienId),
    ngay: ca?.ngay ?? dangSua.ngay,
    gio_bat_dau: ca ? dinhDangGio(ca.gio_bat_dau) : "",
    gio_ket_thuc: ca ? dinhDangGio(ca.gio_ket_thuc) : "",
    ghi_chu: ca?.ghi_chu ?? "",
  });
  const [loi, setLoi] = useState<Record<string, string>>({});
  const [dangGui, setDangGui] = useState<"luu" | "xoa" | null>(null);
  const mo = dm?.gio_mo_cua.find((g) => g.thu === new Date(`${gt.ngay}T00:00:00Z`).getUTCDay());
  const mau = mo
    ? [
        { nhan: "Cả ngày", tu: dinhDangGio(mo.gio_mo), den: dinhDangGio(mo.gio_dong) },
        { nhan: "Sáng", tu: dinhDangGio(mo.gio_mo), den: "14:00" },
        { nhan: "Chiều", tu: "14:00", den: dinhDangGio(mo.gio_dong) },
      ].filter((m) => m.tu < m.den)
    : [];
  const doi = (k: keyof typeof gt) => (e: { target: { value: string } }) => setGt((c) => ({ ...c, [k]: e.target.value }));

  const gui = async (e: FormEvent) => {
    e.preventDefault();
    const kq = caTrucSchema.safeParse(gt);
    if (!kq.success) {
      setLoi(Object.fromEntries(kq.error.issues.map((i) => [i.path.join("."), i.message])));
      return;
    }
    setDangGui("luu");
    try {
      await goiApi(ca ? `/ca-truc/${ca.id}` : "/ca-truc", ca ? "PATCH" : "POST", kq.data);
      tb.thanhCong(ca ? "Đã lưu ca trực" : "Đã thêm ca trực");
      xong();
      dong();
    } catch (err) {
      setLoi(loiTheoTruong(err));
      tb.loi(err);
    } finally {
      setDangGui(null);
    }
  };

  const xoa = async () => {
    if (!ca) return;
    setDangGui("xoa");
    try {
      await goiApi(`/ca-truc/${ca.id}`, "DELETE");
      tb.thanhCong("Đã xóa ca trực");
      xong();
      dong();
    } catch (err) {
      tb.loi(err);
    } finally {
      setDangGui(null);
    }
  };

  return (
    <HopThoai mo dong={dong} tieuDe={ca ? "Sửa ca trực" : "Thêm ca trực"}>
      <form onSubmit={gui} noValidate className="grid gap-3 sm:grid-cols-2">
        <Truong nhan="Nhân viên" batBuoc loi={loi.nhan_vien_id}>
          {(id) => (
            <select id={id} className="o-nhap" value={gt.nhan_vien_id} onChange={doi("nhan_vien_id")}>
              {nhanVien.map((n) => (
                <option key={n.id} value={n.id}>
                  {n.ho_ten} ({NHAN_VAI_TRO[n.vai_tro]})
                </option>
              ))}
            </select>
          )}
        </Truong>
        <Truong nhan="Ngày" batBuoc loi={loi.ngay}>
          {(id) => <input id={id} type="date" min={homNay()} className="o-nhap" value={gt.ngay} onChange={doi("ngay")} />}
        </Truong>
        {mau.length > 0 && (
          <div className="flex flex-wrap gap-1.5 sm:col-span-2">
            {mau.map((m) => (
              <Nut key={m.nhan} kieu="phu" nho onClick={() => setGt((c) => ({ ...c, gio_bat_dau: m.tu, gio_ket_thuc: m.den }))}>
                {m.nhan} {m.tu}–{m.den}
              </Nut>
            ))}
          </div>
        )}
        <Truong nhan="Từ" batBuoc loi={loi.gio_bat_dau}>
          {(id) => <input id={id} type="time" step={1800} className="o-nhap" value={gt.gio_bat_dau} onChange={doi("gio_bat_dau")} />}
        </Truong>
        <Truong nhan="Đến" batBuoc loi={loi.gio_ket_thuc}>
          {(id) => <input id={id} type="time" step={1800} className="o-nhap" value={gt.gio_ket_thuc} onChange={doi("gio_ket_thuc")} />}
        </Truong>
        <Truong nhan="Ghi chú" className="sm:col-span-2">
          {(id) => <input id={id} className="o-nhap" value={gt.ghi_chu} onChange={doi("ghi_chu")} />}
        </Truong>
        {ca && ca.so_lich_hen > 0 && (
          <p className="text-sm text-amber-800 sm:col-span-2">Ca này đang có {ca.so_lich_hen} lịch hẹn.</p>
        )}
        <div className="flex flex-wrap justify-end gap-2 sm:col-span-2">
          {ca && (
            <Nut kieu="nguy-hiem" className="mr-auto" dangXuLy={dangGui === "xoa"} onClick={xoa}>
              Xóa ca
            </Nut>
          )}
          <Nut kieu="phu" onClick={dong}>
            Thôi
          </Nut>
          <Nut type="submit" dangXuLy={dangGui === "luu"}>
            Lưu
          </Nut>
        </div>
      </form>
    </HopThoai>
  );
}
