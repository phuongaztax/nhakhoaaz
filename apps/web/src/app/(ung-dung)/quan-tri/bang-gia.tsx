"use client";

import {
  congNgay,
  datGiaSchema,
  type DichVuBangGia,
  dichVuSchema,
  dinhDangNgay,
  dinhDangSo,
  dinhDangTien,
  homNay,
} from "@nhakhoa/shared";
import { type FormEvent, useState } from "react";
import { useThongBao } from "@/components/thong-bao";
import { DangTai, HopThoai, KhungLoi, Nhan, Nut, Rong, Truong } from "@/components/ui";
import { goiApi, loiTheoTruong, useApi } from "@/lib/api";
import { useDanhMuc } from "@/lib/danh-muc";

/** UC26 — bảng giá theo khoảng hiệu lực (QĐ-04, QĐ-13): không sửa giá đã áp dụng, chỉ đặt giá mới từ một ngày */
export function BangGia() {
  const { data, error, isLoading, mutate } = useApi<DichVuBangGia[]>("/bang-gia");
  const [chon, setChon] = useState<{ dv: DichVuBangGia | null; cheDo: "gia" | "dich-vu" | "dinh-muc" } | null>(null);
  const { mutate: lamMoiDanhMuc } = useDanhMuc();

  if (error) return <KhungLoi loi={error} thuLai={() => mutate()} />;
  if (isLoading || !data) return <DangTai />;

  const xong = (moi: DichVuBangGia) => {
    mutate(data.some((d) => d.id === moi.id) ? data.map((d) => (d.id === moi.id ? moi : d)) : [...data, moi], { revalidate: false });
    lamMoiDanhMuc();
  };

  return (
    <>
      <div className="mb-3 flex justify-end">
        <Nut onClick={() => setChon({ dv: null, cheDo: "dich-vu" })}>+ Dịch vụ</Nut>
      </div>
      <div className="the overflow-x-auto">
        <table className="bang">
          <thead>
            <tr>
              <th>Dịch vụ</th>
              <th className="text-right">Giá đang áp dụng</th>
              <th>Giá sắp áp dụng</th>
              <th>Định mức vật tư</th>
              <th className="text-right">Thao tác</th>
            </tr>
          </thead>
          <tbody>
            {data.map((dv) => (
              <tr key={dv.id} className={dv.dang_su_dung ? "" : "opacity-60"}>
                <td>
                  <div className="font-medium text-slate-900">{dv.ten}</div>
                  <div className="text-xs text-slate-500">
                    {dv.ma}
                    {dv.nhom && ` · ${dv.nhom}`}
                    {dv.theo_rang && " · theo răng"}
                    {dv.la_goi_lieu_trinh && ` · gói ${dv.so_buoi_mac_dinh} buổi`}
                    {!dv.dang_su_dung && " · ngừng"}
                  </div>
                </td>
                <td className="text-right font-medium whitespace-nowrap">
                  {dv.gia_hien_tai === null ? <span className="text-rose-700">Chưa có giá</span> : dinhDangTien(dv.gia_hien_tai)}
                </td>
                <td className="whitespace-nowrap">
                  {dv.gia_tiep_theo ? (
                    <Nhan mau="bg-sky-50 text-sky-800 ring-sky-200">
                      {dinhDangTien(dv.gia_tiep_theo.don_gia)} từ {dinhDangNgay(dv.gia_tiep_theo.hieu_luc_tu)}
                    </Nhan>
                  ) : (
                    <span className="text-slate-400">—</span>
                  )}
                </td>
                <td className="text-xs text-slate-600">
                  {dv.dinh_muc.length ? dv.dinh_muc.map((m) => `${m.ten} ×${dinhDangSo(m.so_luong)}`).join(", ") : "—"}
                </td>
                <td>
                  <div className="flex justify-end gap-1">
                    <Nut nho onClick={() => setChon({ dv, cheDo: "gia" })}>
                      Đổi giá
                    </Nut>
                    <Nut nho kieu="phu" onClick={() => setChon({ dv, cheDo: "dinh-muc" })}>
                      Định mức
                    </Nut>
                    <Nut nho kieu="nhat" onClick={() => setChon({ dv, cheDo: "dich-vu" })}>
                      Sửa
                    </Nut>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-2 text-xs text-slate-500">
        Hóa đơn đã lập giữ nguyên giá lúc lập. Giá mới chỉ áp dụng từ hôm nay trở đi; giá hẹn chưa tới ngày thì xóa được.
      </p>
      {chon?.cheDo === "gia" && chon.dv && <HopThoaiDatGia dv={chon.dv} dong={() => setChon(null)} xong={xong} />}
      {chon?.cheDo === "dich-vu" && <HopThoaiDichVu dv={chon.dv} dong={() => setChon(null)} xong={xong} />}
      {chon?.cheDo === "dinh-muc" && chon.dv && <HopThoaiDinhMuc dv={chon.dv} dong={() => setChon(null)} xong={xong} />}
    </>
  );
}

function HopThoaiDatGia({ dv, dong, xong }: { dv: DichVuBangGia; dong: () => void; xong: (d: DichVuBangGia) => void }) {
  const tb = useThongBao();
  const [gia, setGia] = useState("");
  const [tu, setTu] = useState(congNgay(homNay(), 1));
  const [ghiChu, setGhiChu] = useState("");
  const [loi, setLoi] = useState<Record<string, string>>({});
  const [dangGui, setDangGui] = useState<string | null>(null);

  const gui = async (e: FormEvent) => {
    e.preventDefault();
    const kq = datGiaSchema.safeParse({ dich_vu_id: dv.id, don_gia: gia, hieu_luc_tu: tu, ghi_chu: ghiChu });
    if (!kq.success) {
      setLoi(Object.fromEntries(kq.error.issues.map((i) => [i.path.join("."), i.message])));
      return;
    }
    setDangGui("luu");
    try {
      xong(await goiApi<DichVuBangGia>("/bang-gia", "POST", kq.data));
      tb.thanhCong(`Giá mới ${dinhDangTien(kq.data.don_gia)} áp dụng từ ${dinhDangNgay(kq.data.hieu_luc_tu)}`);
      dong();
    } catch (err) {
      setLoi(loiTheoTruong(err));
      tb.loi(err);
    } finally {
      setDangGui(null);
    }
  };

  const xoaGiaHen = async (giaId: number) => {
    setDangGui(`xoa-${giaId}`);
    try {
      xong(await goiApi<DichVuBangGia>(`/bang-gia/${giaId}`, "DELETE"));
      tb.thanhCong("Đã xóa giá hẹn");
      dong();
    } catch (err) {
      tb.loi(err);
    } finally {
      setDangGui(null);
    }
  };

  return (
    <HopThoai mo dong={dong} tieuDe={`Đổi giá: ${dv.ten}`}>
      <form onSubmit={gui} noValidate className="grid gap-3 sm:grid-cols-2">
        <p className="text-sm text-slate-600 sm:col-span-2">
          Đang áp dụng: <b>{dinhDangTien(dv.gia_hien_tai)}</b>
        </p>
        <Truong nhan="Giá mới (đ)" batBuoc loi={loi.don_gia}>
          {(id) => (
            <input
              id={id}
              inputMode="numeric"
              className="o-nhap text-right"
              value={gia === "" ? "" : Number(gia).toLocaleString("vi-VN")}
              onChange={(e) => setGia(e.target.value.replace(/\D/g, ""))}
              autoFocus
            />
          )}
        </Truong>
        <Truong nhan="Áp dụng từ ngày" batBuoc loi={loi.hieu_luc_tu}>
          {(id) => <input id={id} type="date" min={homNay()} className="o-nhap" value={tu} onChange={(e) => setTu(e.target.value)} />}
        </Truong>
        <Truong nhan="Ghi chú" className="sm:col-span-2">
          {(id) => <input id={id} className="o-nhap" value={ghiChu} onChange={(e) => setGhiChu(e.target.value)} placeholder="VD: điều chỉnh giá vật liệu" />}
        </Truong>
        <div className="flex justify-end gap-2 sm:col-span-2">
          <Nut kieu="phu" onClick={dong}>
            Thôi
          </Nut>
          <Nut type="submit" dangXuLy={dangGui === "luu"}>
            Đặt giá
          </Nut>
        </div>
      </form>
      <h3 className="mt-5 mb-2 text-sm font-semibold text-slate-700">Lịch sử giá</h3>
      {dv.lich_su_gia.length === 0 ? (
        <Rong>Chưa có giá.</Rong>
      ) : (
        <ul className="divide-y divide-slate-100 text-sm">
          {dv.lich_su_gia.map((g) => (
            <li key={g.id} className="flex flex-wrap items-center gap-2 py-1.5">
              <b className="w-28 text-right">{dinhDangTien(g.don_gia)}</b>
              <span className="text-slate-600">
                {dinhDangNgay(g.hieu_luc_tu)} → {g.hieu_luc_den ? dinhDangNgay(congNgay(g.hieu_luc_den, -1)) : "nay"}
              </span>
              {g.nguoi_dat && <span className="text-xs text-slate-500">{g.nguoi_dat}</span>}
              {g.ghi_chu && <span className="text-xs text-slate-500">· {g.ghi_chu}</span>}
              {g.hieu_luc_tu > homNay() && (
                <Nut kieu="nhat" nho className="ml-auto text-rose-700" dangXuLy={dangGui === `xoa-${g.id}`} onClick={() => xoaGiaHen(g.id)}>
                  Xóa giá hẹn
                </Nut>
              )}
            </li>
          ))}
        </ul>
      )}
    </HopThoai>
  );
}

function HopThoaiDichVu({ dv, dong, xong }: { dv: DichVuBangGia | null; dong: () => void; xong: (d: DichVuBangGia) => void }) {
  const tb = useThongBao();
  const [gt, setGt] = useState({
    ma: dv?.ma ?? "",
    ten: dv?.ten ?? "",
    nhom: dv?.nhom ?? "",
    theo_rang: dv?.theo_rang ?? false,
    la_goi_lieu_trinh: dv?.la_goi_lieu_trinh ?? false,
    so_buoi_mac_dinh: dv?.so_buoi_mac_dinh ? String(dv.so_buoi_mac_dinh) : "",
    so_khung_du_kien: String(dv?.so_khung_du_kien ?? 1),
    dang_su_dung: dv?.dang_su_dung ?? true,
    don_gia: "",
  });
  const [loi, setLoi] = useState<Record<string, string>>({});
  const [dangGui, setDangGui] = useState(false);
  const doi = (k: keyof typeof gt) => (e: { target: { value: string } }) => setGt((c) => ({ ...c, [k]: e.target.value }));
  const danh = (k: "theo_rang" | "la_goi_lieu_trinh" | "dang_su_dung") => (e: { target: { checked: boolean } }) =>
    setGt((c) => ({ ...c, [k]: e.target.checked }));

  const gui = async (e: FormEvent) => {
    e.preventDefault();
    const kq = dichVuSchema.safeParse({
      ...gt,
      so_buoi_mac_dinh: gt.la_goi_lieu_trinh && gt.so_buoi_mac_dinh ? gt.so_buoi_mac_dinh : undefined,
      don_gia: !dv && gt.don_gia !== "" ? gt.don_gia : undefined,
    });
    if (!kq.success) {
      setLoi(Object.fromEntries(kq.error.issues.map((i) => [i.path.join("."), i.message])));
      return;
    }
    setDangGui(true);
    try {
      xong(await goiApi<DichVuBangGia>(dv ? `/dich-vu/${dv.id}` : "/dich-vu", dv ? "PATCH" : "POST", kq.data));
      tb.thanhCong(dv ? "Đã lưu dịch vụ" : "Đã thêm dịch vụ");
      dong();
    } catch (err) {
      setLoi(loiTheoTruong(err));
      tb.loi(err);
    } finally {
      setDangGui(false);
    }
  };

  return (
    <HopThoai mo dong={dong} tieuDe={dv ? `Sửa dịch vụ: ${dv.ten}` : "Thêm dịch vụ"}>
      <form onSubmit={gui} noValidate className="grid gap-3 sm:grid-cols-2">
        <Truong nhan="Mã" batBuoc loi={loi.ma}>
          {(id) => <input id={id} className="o-nhap uppercase" value={gt.ma} onChange={doi("ma")} />}
        </Truong>
        <Truong nhan="Nhóm" loi={loi.nhom}>
          {(id) => <input id={id} className="o-nhap" value={gt.nhom} onChange={doi("nhom")} placeholder="Điều trị, Phục hình…" />}
        </Truong>
        <Truong nhan="Tên dịch vụ" batBuoc loi={loi.ten} className="sm:col-span-2">
          {(id) => <input id={id} className="o-nhap" value={gt.ten} onChange={doi("ten")} />}
        </Truong>
        <Truong nhan="Số khung 30 phút thường cần" loi={loi.so_khung_du_kien}>
          {(id) => <input id={id} inputMode="numeric" className="o-nhap" value={gt.so_khung_du_kien} onChange={doi("so_khung_du_kien")} />}
        </Truong>
        {!dv && (
          <Truong nhan="Giá ban đầu (đ)" loi={loi.don_gia} goiY="Áp dụng từ hôm nay">
            {(id) => <input id={id} inputMode="numeric" className="o-nhap" value={gt.don_gia} onChange={(e) => setGt((c) => ({ ...c, don_gia: e.target.value.replace(/\D/g, "") }))} />}
          </Truong>
        )}
        <div className="flex flex-col gap-2 text-sm text-slate-700 sm:col-span-2">
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={gt.theo_rang} onChange={danh("theo_rang")} /> Làm theo từng răng (phải ghi số răng)
          </label>
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={gt.la_goi_lieu_trinh} onChange={danh("la_goi_lieu_trinh")} /> Gói liệu trình (niềng, implant…)
          </label>
          {gt.la_goi_lieu_trinh && (
            <Truong nhan="Số buổi mặc định" batBuoc loi={loi.so_buoi_mac_dinh}>
              {(id) => <input id={id} inputMode="numeric" className="o-nhap w-32" value={gt.so_buoi_mac_dinh} onChange={doi("so_buoi_mac_dinh")} />}
            </Truong>
          )}
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={gt.dang_su_dung} onChange={danh("dang_su_dung")} /> Đang cung cấp
          </label>
        </div>
        <div className="flex justify-end gap-2 sm:col-span-2">
          <Nut kieu="phu" onClick={dong}>
            Thôi
          </Nut>
          <Nut type="submit" dangXuLy={dangGui}>
            {dv ? "Lưu" : "Thêm"}
          </Nut>
        </div>
      </form>
    </HopThoai>
  );
}

function HopThoaiDinhMuc({ dv, dong, xong }: { dv: DichVuBangGia; dong: () => void; xong: (d: DichVuBangGia) => void }) {
  const tb = useThongBao();
  const { data: dm } = useDanhMuc();
  const [dongDm, setDongDm] = useState(dv.dinh_muc.map((m) => ({ mat_hang_id: String(m.mat_hang_id), so_luong: String(m.so_luong) })));
  const [dangGui, setDangGui] = useState(false);

  const luu = async () => {
    setDangGui(true);
    try {
      xong(
        await goiApi<DichVuBangGia>(`/dich-vu/${dv.id}/dinh-muc`, "PUT", {
          dong: dongDm.filter((d) => d.mat_hang_id).map((d) => ({ mat_hang_id: Number(d.mat_hang_id), so_luong: Number(d.so_luong) })),
        }),
      );
      tb.thanhCong("Đã lưu định mức — áp dụng cho lần làm dịch vụ sau");
      dong();
    } catch (e) {
      tb.loi(e);
    } finally {
      setDangGui(false);
    }
  };

  return (
    <HopThoai mo dong={dong} tieuDe={`Định mức vật tư: ${dv.ten}`}>
      <p className="mb-3 text-sm text-slate-600">Mỗi lần ghi dịch vụ, hệ thống tự trừ các vật tư này (× số lượng dịch vụ).</p>
      <div className="flex flex-col gap-2">
        {dongDm.map((d, i) => (
          <div key={i} className="flex gap-2">
            <select
              className="o-nhap flex-[3]"
              value={d.mat_hang_id}
              aria-label="Vật tư"
              onChange={(e) => setDongDm((c) => c.map((x, j) => (j === i ? { ...x, mat_hang_id: e.target.value } : x)))}
            >
              <option value="">— Vật tư —</option>
              {dm?.vat_tu.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.ten} ({v.don_vi_tinh})
                </option>
              ))}
            </select>
            <input
              className="o-nhap flex-1"
              inputMode="decimal"
              aria-label="Số lượng"
              value={d.so_luong}
              onChange={(e) => setDongDm((c) => c.map((x, j) => (j === i ? { ...x, so_luong: e.target.value.replace(/[^\d.]/g, "") } : x)))}
            />
            <Nut kieu="nhat" onClick={() => setDongDm((c) => c.filter((_, j) => j !== i))} aria-label="Bỏ dòng">
              ✕
            </Nut>
          </div>
        ))}
        <Nut kieu="phu" nho className="self-start" onClick={() => setDongDm((c) => [...c, { mat_hang_id: "", so_luong: "1" }])}>
          + Vật tư
        </Nut>
      </div>
      <div className="mt-4 flex justify-end gap-2">
        <Nut kieu="phu" onClick={dong}>
          Thôi
        </Nut>
        <Nut dangXuLy={dangGui} onClick={luu}>
          Lưu định mức
        </Nut>
      </div>
    </HopThoai>
  );
}
