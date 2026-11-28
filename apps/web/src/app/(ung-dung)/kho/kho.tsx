"use client";

import {
  type CanhBaoTonKho,
  dinhDangSo,
  dinhDangThoiDiem,
  dinhDangTien,
  type GiaoDichKho,
  huyHongSchema,
  kiemKeSchema,
  LOAI_MAT_HANG,
  type LoaiMatHang,
  matHangSchema,
  type MatHangTon,
  NHAN_LOAI_GIAO_DICH_KHO,
  NHAN_LOAI_MAT_HANG,
  nhapKhoSchema,
} from "@nhakhoa/shared";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { type FormEvent, useState } from "react";
import { useThongBao } from "@/components/thong-bao";
import { DangTai, HopThoai, KhungLoi, Nhan, Nut, Rong, TieuDeTrang, Truong } from "@/components/ui";
import { goiApi, loiTheoTruong, useApi } from "@/lib/api";

type The = "ton-kho" | "canh-bao";
type CheDo = "nhap" | "huy" | "kiem-ke";

/** UC27/UC28 — kho thuốc & vật tư của Quản lý */
export function Kho() {
  const router = useRouter();
  const pathname = usePathname();
  const the = (useSearchParams().get("the") as The | null) ?? "ton-kho";
  const ton = useApi<MatHangTon[]>("/kho");
  const canhBao = useApi<CanhBaoTonKho[]>("/kho/canh-bao");
  const [mhSua, setMhSua] = useState<MatHangTon | "moi" | null>(null);
  const capNhat = () => {
    ton.mutate();
    canhBao.mutate();
  };

  return (
    <>
      <TieuDeTrang
        tieuDe="Kho thuốc & vật tư"
        phu="Tồn kho = cộng dồn sổ kho. Kê thuốc và làm dịch vụ tự trừ kho; dưới ngưỡng thì báo Quản lý."
        hanhDong={<Nut onClick={() => setMhSua("moi")}>+ Mặt hàng</Nut>}
      />
      <div role="tablist" className="mb-4 flex gap-1 overflow-x-auto border-b border-slate-200">
        {(
          [
            ["ton-kho", "Tồn kho", 0],
            ["canh-bao", "Cảnh báo", canhBao.data?.length ?? 0],
          ] as const
        ).map(([ma, nhan, so]) => (
          <button
            key={ma}
            role="tab"
            aria-selected={the === ma}
            onClick={() => router.replace(`${pathname}?the=${ma}`)}
            className={`-mb-px flex shrink-0 items-center gap-1.5 border-b-2 px-3 py-2 text-sm font-medium ${
              the === ma ? "border-teal-700 text-teal-800" : "border-transparent text-slate-500 hover:text-slate-800"
            }`}
          >
            {nhan}
            {so > 0 && <span className="rounded-full bg-rose-100 px-1.5 text-xs text-rose-800">{so}</span>}
          </button>
        ))}
      </div>
      {the === "ton-kho" ? (
        <TonKho ton={ton} capNhat={capNhat} sua={setMhSua} />
      ) : (
        <CanhBao canhBao={canhBao} ton={ton.data ?? []} capNhat={capNhat} />
      )}
      {mhSua && <HopThoaiMatHang mh={mhSua === "moi" ? null : mhSua} dong={() => setMhSua(null)} xong={capNhat} />}
    </>
  );
}

function TonKho({
  ton,
  capNhat,
  sua,
}: {
  ton: ReturnType<typeof useApi<MatHangTon[]>>;
  capNhat: () => void;
  sua: (m: MatHangTon) => void;
}) {
  const [loai, setLoai] = useState<LoaiMatHang | "">("");
  const [tuKhoa, setTuKhoa] = useState("");
  const [giaoDich, setGiaoDich] = useState<{ mh: MatHangTon; cheDo: CheDo } | null>(null);
  const [soKho, setSoKho] = useState<MatHangTon | null>(null);
  const { data, error, isLoading, mutate } = ton;

  if (error) return <KhungLoi loi={error} thuLai={() => mutate()} />;
  if (isLoading || !data) return <DangTai />;

  const boDau = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/gi, "d").toLowerCase();
  const hien = data.filter(
    (m) => (!loai || m.loai === loai) && (!tuKhoa || boDau(`${m.ma} ${m.ten}`).includes(boDau(tuKhoa))),
  );

  return (
    <>
      <div className="mb-3 flex flex-wrap gap-2">
        <input
          className="o-nhap min-w-48 flex-1"
          value={tuKhoa}
          onChange={(e) => setTuKhoa(e.target.value)}
          placeholder="Tìm theo mã hoặc tên"
          aria-label="Tìm mặt hàng"
        />
        <select className="o-nhap w-auto" value={loai} onChange={(e) => setLoai(e.target.value as LoaiMatHang | "")} aria-label="Loại">
          <option value="">Thuốc + vật tư</option>
          {LOAI_MAT_HANG.map((l) => (
            <option key={l} value={l}>
              {NHAN_LOAI_MAT_HANG[l]}
            </option>
          ))}
        </select>
      </div>
      <div className="the overflow-x-auto">
        <table className="bang">
          <thead>
            <tr>
              <th>Mặt hàng</th>
              <th className="text-right">Tồn kho</th>
              <th className="text-right">Ngưỡng báo</th>
              <th className="text-right">Giá bán</th>
              <th className="text-right">Thao tác</th>
            </tr>
          </thead>
          <tbody>
            {hien.map((m) => (
              <tr key={m.id} className={m.dang_su_dung ? "" : "opacity-60"}>
                <td>
                  <button type="button" onClick={() => sua(m)} className="text-left font-medium text-slate-900 hover:underline">
                    {m.ten}
                  </button>
                  <div className="text-xs text-slate-500">
                    {m.ma} · {NHAN_LOAI_MAT_HANG[m.loai]}
                    {!m.dang_su_dung && " · ngừng dùng"}
                  </div>
                </td>
                <td className="text-right whitespace-nowrap">
                  <span className={m.duoi_nguong ? "font-semibold text-rose-700" : "text-slate-900"}>{dinhDangSo(m.ton_kho)}</span>{" "}
                  <span className="text-xs text-slate-500">{m.don_vi_tinh}</span>
                  {m.duoi_nguong && (
                    <div>
                      <Nhan mau="bg-rose-50 text-rose-700 ring-rose-200">Dưới ngưỡng</Nhan>
                    </div>
                  )}
                </td>
                <td className="text-right whitespace-nowrap text-slate-600">{dinhDangSo(m.nguong_canh_bao)}</td>
                <td className="text-right whitespace-nowrap text-slate-600">{m.gia_ban === null ? "—" : dinhDangTien(m.gia_ban)}</td>
                <td>
                  <div className="flex justify-end gap-1">
                    <Nut nho onClick={() => setGiaoDich({ mh: m, cheDo: "nhap" })}>
                      Nhập
                    </Nut>
                    <Nut nho kieu="phu" onClick={() => setGiaoDich({ mh: m, cheDo: "kiem-ke" })}>
                      Kiểm kê
                    </Nut>
                    <Nut nho kieu="phu" onClick={() => setGiaoDich({ mh: m, cheDo: "huy" })}>
                      Hủy
                    </Nut>
                    <Nut nho kieu="nhat" onClick={() => setSoKho(m)}>
                      Sổ kho
                    </Nut>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {hien.length === 0 && <Rong>Không có mặt hàng phù hợp.</Rong>}
      </div>
      {giaoDich && (
        <HopThoaiGiaoDich mh={giaoDich.mh} cheDo={giaoDich.cheDo} dong={() => setGiaoDich(null)} xong={capNhat} />
      )}
      {soKho && <HopThoaiSoKho mh={soKho} dong={() => setSoKho(null)} />}
    </>
  );
}

function CanhBao({
  canhBao,
  ton,
  capNhat,
}: {
  canhBao: ReturnType<typeof useApi<CanhBaoTonKho[]>>;
  ton: MatHangTon[];
  capNhat: () => void;
}) {
  const tb = useThongBao();
  const [nhap, setNhap] = useState<MatHangTon | null>(null);
  const [dangXuLy, setDangXuLy] = useState<number | null>(null);
  const { data, error, isLoading, mutate } = canhBao;
  if (error) return <KhungLoi loi={error} thuLai={() => mutate()} />;
  if (isLoading || !data) return <DangTai />;
  if (data.length === 0) return <div className="the"><Rong>Không có cảnh báo tồn kho nào.</Rong></div>;

  const xuLy = async (cb: CanhBaoTonKho) => {
    setDangXuLy(cb.id);
    try {
      await goiApi(`/kho/canh-bao/${cb.id}/xu-ly`, "POST");
      tb.thanhCong(`Đã đánh dấu xử lý: ${cb.ten}`);
      capNhat();
    } catch (e) {
      tb.loi(e);
    } finally {
      setDangXuLy(null);
    }
  };

  return (
    <>
      <p className="mb-3 text-sm text-slate-600">
        Cảnh báo tự đóng khi nhập kho vượt ngưỡng. “Đã xử lý” dùng khi đã đặt hàng nhưng chưa về — lần xuất sau mà vẫn dưới ngưỡng sẽ báo lại.
      </p>
      <ul className="flex flex-col gap-2">
        {data.map((cb) => {
          const mh = ton.find((m) => m.id === cb.mat_hang_id);
          return (
            <li key={cb.id} className="the flex flex-wrap items-center gap-3 border-l-4 border-l-rose-500 p-3">
              <div className="min-w-0 flex-1">
                <div className="font-medium text-slate-900">
                  {cb.ten} <span className="font-normal text-slate-500">· {cb.ma}</span>
                </div>
                <div className="text-sm text-slate-600">
                  Còn <b className="text-rose-700">{dinhDangSo(cb.ton_kho)}</b> {cb.don_vi_tinh} (ngưỡng {dinhDangSo(cb.nguong)}) · báo lúc{" "}
                  {dinhDangThoiDiem(cb.tao_luc)}
                </div>
              </div>
              {mh && (
                <Nut nho onClick={() => setNhap(mh)}>
                  Nhập kho
                </Nut>
              )}
              <Nut nho kieu="phu" dangXuLy={dangXuLy === cb.id} onClick={() => xuLy(cb)}>
                Đã xử lý
              </Nut>
            </li>
          );
        })}
      </ul>
      {nhap && <HopThoaiGiaoDich mh={nhap} cheDo="nhap" dong={() => setNhap(null)} xong={capNhat} />}
    </>
  );
}

const TIEU_DE_CHE_DO: Record<CheDo, string> = { nhap: "Nhập kho", huy: "Hủy hỏng / hết hạn", "kiem-ke": "Kiểm kê" };

function HopThoaiGiaoDich({ mh, cheDo, dong, xong }: { mh: MatHangTon; cheDo: CheDo; dong: () => void; xong: () => void }) {
  const tb = useThongBao();
  const [soLuong, setSoLuong] = useState("");
  const [donGia, setDonGia] = useState("");
  const [ncc, setNcc] = useState("");
  const [ghiChu, setGhiChu] = useState("");
  const [loi, setLoi] = useState<Record<string, string>>({});
  const [dangGui, setDangGui] = useState(false);

  const gui = async (e: FormEvent) => {
    e.preventDefault();
    const [schema, duongDan, body] =
      cheDo === "nhap"
        ? [nhapKhoSchema, "/kho/nhap", { mat_hang_id: mh.id, so_luong: soLuong, don_gia: donGia || undefined, nha_cung_cap: ncc, ghi_chu: ghiChu }]
        : cheDo === "huy"
          ? [huyHongSchema, "/kho/huy-hong", { mat_hang_id: mh.id, so_luong: soLuong, ghi_chu: ghiChu }]
          : [kiemKeSchema, "/kho/kiem-ke", { mat_hang_id: mh.id, so_dem: soLuong, ghi_chu: ghiChu }];
    const kq = schema.safeParse(body);
    if (!kq.success) {
      setLoi(Object.fromEntries(kq.error.issues.map((i) => [i.path.join(".").replace("so_dem", "so_luong"), i.message])));
      return;
    }
    setDangGui(true);
    try {
      const moi = await goiApi<MatHangTon & { chenh_lech?: number }>(duongDan, "POST", kq.data);
      tb.thanhCong(
        cheDo === "kiem-ke"
          ? moi.chenh_lech
            ? `Đã ghi chênh lệch ${moi.chenh_lech > 0 ? "+" : ""}${dinhDangSo(moi.chenh_lech)} ${mh.don_vi_tinh}`
            : "Kiểm kê khớp sổ, không cần điều chỉnh"
          : `Tồn kho mới: ${dinhDangSo(moi.ton_kho)} ${mh.don_vi_tinh}`,
      );
      xong();
      dong();
    } catch (err) {
      setLoi(loiTheoTruong(err));
      tb.loi(err);
    } finally {
      setDangGui(false);
    }
  };

  const nhanSo = cheDo === "kiem-ke" ? "Số đếm thực tế" : cheDo === "nhap" ? "Số lượng nhập" : "Số lượng hủy";
  return (
    <HopThoai mo dong={dong} tieuDe={`${TIEU_DE_CHE_DO[cheDo]}: ${mh.ten}`}>
      <form onSubmit={gui} noValidate className="flex flex-col gap-3">
        <p className="text-sm text-slate-600">
          Tồn trên sổ: <b>{dinhDangSo(mh.ton_kho)}</b> {mh.don_vi_tinh}
        </p>
        <Truong nhan={`${nhanSo} (${mh.don_vi_tinh})`} batBuoc loi={loi.so_luong}>
          {(id) => (
            <input id={id} inputMode="decimal" className="o-nhap" value={soLuong} onChange={(e) => setSoLuong(e.target.value.replace(/[^\d.]/g, ""))} autoFocus />
          )}
        </Truong>
        {cheDo === "kiem-ke" && soLuong !== "" && (
          <p className="text-sm text-slate-600" role="status">
            Chênh lệch: <b>{dinhDangSo(Number(soLuong) - mh.ton_kho)}</b> {mh.don_vi_tinh}
          </p>
        )}
        {cheDo === "nhap" && (
          <div className="grid gap-3 sm:grid-cols-2">
            <Truong nhan="Đơn giá nhập" loi={loi.don_gia}>
              {(id) => <input id={id} inputMode="numeric" className="o-nhap" value={donGia} onChange={(e) => setDonGia(e.target.value.replace(/\D/g, ""))} />}
            </Truong>
            <Truong nhan="Nhà cung cấp" loi={loi.nha_cung_cap}>
              {(id) => <input id={id} className="o-nhap" value={ncc} onChange={(e) => setNcc(e.target.value)} />}
            </Truong>
          </div>
        )}
        <Truong nhan={cheDo === "huy" ? "Lý do hủy" : "Ghi chú"} batBuoc={cheDo === "huy"} loi={loi.ghi_chu}>
          {(id) => <input id={id} className="o-nhap" value={ghiChu} onChange={(e) => setGhiChu(e.target.value)} placeholder={cheDo === "huy" ? "Hết hạn, vỡ, nhiễm bẩn…" : ""} />}
        </Truong>
        <div className="flex justify-end gap-2">
          <Nut kieu="phu" onClick={dong}>
            Thôi
          </Nut>
          <Nut type="submit" kieu={cheDo === "huy" ? "nguy-hiem" : "chinh"} dangXuLy={dangGui}>
            {TIEU_DE_CHE_DO[cheDo]}
          </Nut>
        </div>
      </form>
    </HopThoai>
  );
}

function HopThoaiSoKho({ mh, dong }: { mh: MatHangTon; dong: () => void }) {
  const { data, error, isLoading, mutate } = useApi<GiaoDichKho[]>(`/kho/${mh.id}/so-kho`);
  return (
    <HopThoai mo dong={dong} tieuDe={`Sổ kho: ${mh.ten}`} rong="max-w-3xl">
      {error ? (
        <KhungLoi loi={error} thuLai={() => mutate()} />
      ) : isLoading || !data ? (
        <DangTai />
      ) : data.length === 0 ? (
        <Rong>Chưa có giao dịch.</Rong>
      ) : (
        <div className="-mx-5 overflow-x-auto">
          <table className="bang">
            <thead>
              <tr>
                <th>Thời điểm</th>
                <th>Loại</th>
                <th className="text-right">SL</th>
                <th className="text-right">Tồn sau</th>
                <th>Chi tiết</th>
              </tr>
            </thead>
            <tbody>
              {data.map((g) => (
                <tr key={g.id}>
                  <td className="whitespace-nowrap">{dinhDangThoiDiem(g.created_at)}</td>
                  <td className="whitespace-nowrap">{NHAN_LOAI_GIAO_DICH_KHO[g.loai]}</td>
                  <td className={`text-right whitespace-nowrap ${g.so_luong > 0 ? "text-emerald-700" : "text-slate-900"}`}>
                    {g.so_luong > 0 ? "+" : ""}
                    {dinhDangSo(g.so_luong)}
                  </td>
                  <td className="text-right whitespace-nowrap">{dinhDangSo(g.ton_sau)}</td>
                  <td className="text-slate-600">
                    {g.phieu_id && (
                      <Link href={`/kham/${g.phieu_id}`} className="text-teal-800 hover:underline">
                        {g.benh_nhan_ten ?? `Phiếu #${g.phieu_id}`}
                      </Link>
                    )}
                    {g.nha_cung_cap && <span>{g.nha_cung_cap} </span>}
                    {g.don_gia !== null && <span>{dinhDangTien(g.don_gia)}/{mh.don_vi_tinh} </span>}
                    {g.ghi_chu && <span className="text-slate-500">{g.ghi_chu}</span>}
                    {g.nhan_vien_ten && <div className="text-xs text-slate-500">{g.nhan_vien_ten}</div>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </HopThoai>
  );
}

function HopThoaiMatHang({ mh, dong, xong }: { mh: MatHangTon | null; dong: () => void; xong: () => void }) {
  const tb = useThongBao();
  const [gt, setGt] = useState({
    ma: mh?.ma ?? "",
    ten: mh?.ten ?? "",
    loai: (mh?.loai ?? "vat_tu") as LoaiMatHang,
    don_vi_tinh: mh?.don_vi_tinh ?? "",
    nguong_canh_bao: mh ? String(mh.nguong_canh_bao) : "0",
    gia_ban: mh?.gia_ban === null || mh?.gia_ban === undefined ? "" : String(mh.gia_ban),
    dang_su_dung: mh?.dang_su_dung ?? true,
  });
  const [loi, setLoi] = useState<Record<string, string>>({});
  const [dangGui, setDangGui] = useState(false);
  const doi = (k: keyof typeof gt) => (e: { target: { value: string } }) => setGt((c) => ({ ...c, [k]: e.target.value }));

  const gui = async (e: FormEvent) => {
    e.preventDefault();
    const kq = matHangSchema.safeParse({ ...gt, gia_ban: gt.loai === "thuoc" && gt.gia_ban !== "" ? gt.gia_ban : undefined });
    if (!kq.success) {
      setLoi(Object.fromEntries(kq.error.issues.map((i) => [i.path.join("."), i.message])));
      return;
    }
    setDangGui(true);
    try {
      await goiApi(mh ? `/mat-hang/${mh.id}` : "/mat-hang", mh ? "PATCH" : "POST", kq.data);
      tb.thanhCong(mh ? "Đã lưu mặt hàng" : "Đã thêm mặt hàng — nhập kho để có tồn");
      xong();
      dong();
    } catch (err) {
      setLoi(loiTheoTruong(err));
      tb.loi(err);
    } finally {
      setDangGui(false);
    }
  };

  return (
    <HopThoai mo dong={dong} tieuDe={mh ? `Sửa: ${mh.ten}` : "Thêm mặt hàng"}>
      <form onSubmit={gui} noValidate className="grid gap-3 sm:grid-cols-2">
        <Truong nhan="Loại" batBuoc>
          {(id) => (
            <select id={id} className="o-nhap" value={gt.loai} onChange={doi("loai")}>
              {LOAI_MAT_HANG.map((l) => (
                <option key={l} value={l}>
                  {NHAN_LOAI_MAT_HANG[l]}
                </option>
              ))}
            </select>
          )}
        </Truong>
        <Truong nhan="Mã" batBuoc loi={loi.ma}>
          {(id) => <input id={id} className="o-nhap uppercase" value={gt.ma} onChange={doi("ma")} />}
        </Truong>
        <Truong nhan="Tên" batBuoc loi={loi.ten} className="sm:col-span-2">
          {(id) => <input id={id} className="o-nhap" value={gt.ten} onChange={doi("ten")} />}
        </Truong>
        <Truong nhan="Đơn vị tính" batBuoc loi={loi.don_vi_tinh}>
          {(id) => <input id={id} className="o-nhap" value={gt.don_vi_tinh} onChange={doi("don_vi_tinh")} placeholder="viên, gói, ống…" />}
        </Truong>
        <Truong nhan="Ngưỡng cảnh báo" loi={loi.nguong_canh_bao} goiY="Tồn ≤ ngưỡng thì báo Quản lý; 0 = không báo">
          {(id) => <input id={id} inputMode="decimal" className="o-nhap" value={gt.nguong_canh_bao} onChange={doi("nguong_canh_bao")} />}
        </Truong>
        {gt.loai === "thuoc" && (
          <Truong nhan="Giá bán (đ / đơn vị)" batBuoc loi={loi.gia_ban} goiY="Đổi giá chỉ áp dụng cho hóa đơn lập sau">
            {(id) => <input id={id} inputMode="numeric" className="o-nhap" value={gt.gia_ban} onChange={(e) => setGt((c) => ({ ...c, gia_ban: e.target.value.replace(/\D/g, "") }))} />}
          </Truong>
        )}
        <label className="flex items-center gap-2 self-end pb-2 text-sm text-slate-700">
          <input type="checkbox" checked={gt.dang_su_dung} onChange={(e) => setGt((c) => ({ ...c, dang_su_dung: e.target.checked }))} />
          Đang sử dụng
        </label>
        <div className="flex justify-end gap-2 sm:col-span-2">
          <Nut kieu="phu" onClick={dong}>
            Thôi
          </Nut>
          <Nut type="submit" dangXuLy={dangGui}>
            {mh ? "Lưu" : "Thêm"}
          </Nut>
        </div>
      </form>
    </HopThoai>
  );
}
