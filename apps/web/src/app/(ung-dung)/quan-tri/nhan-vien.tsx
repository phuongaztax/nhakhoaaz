"use client";

import {
  dinhDangThoiDiem,
  type Ghe,
  gheSchema,
  NHAN_VAI_TRO,
  type NhanVien,
  nhanVienSchema,
  taiKhoanSuaSchema,
  taiKhoanTaoSchema,
  VAI_TRO,
} from "@nhakhoa/shared";
import { type FormEvent, useState } from "react";
import { useNguoiDung } from "@/components/khung-ung-dung";
import { useThongBao } from "@/components/thong-bao";
import { DangTai, HopThoai, KhungLoi, Nhan, Nut, Truong } from "@/components/ui";
import { goiApi, loiTheoTruong, useApi } from "@/lib/api";
import { useDanhMuc } from "@/lib/danh-muc";

/** UC30 — nhân viên & tài khoản đăng nhập */
export function QuanLyNhanVien() {
  const nd = useNguoiDung();
  const { data, error, isLoading, mutate } = useApi<NhanVien[]>("/nhan-vien");
  const [sua, setSua] = useState<NhanVien | "moi" | null>(null);
  const [taiKhoan, setTaiKhoan] = useState<NhanVien | null>(null);
  const { mutate: lamMoiDanhMuc } = useDanhMuc();

  if (error) return <KhungLoi loi={error} thuLai={() => mutate()} />;
  if (isLoading || !data) return <DangTai />;
  const xong = () => {
    mutate();
    lamMoiDanhMuc();
  };

  return (
    <>
      <div className="mb-3 flex justify-end">
        <Nut onClick={() => setSua("moi")}>+ Nhân viên</Nut>
      </div>
      <div className="the overflow-x-auto">
        <table className="bang">
          <thead>
            <tr>
              <th>Nhân viên</th>
              <th>Vai trò</th>
              <th>Liên hệ</th>
              <th>Tài khoản</th>
              <th className="text-right">Thao tác</th>
            </tr>
          </thead>
          <tbody>
            {data.map((n) => (
              <tr key={n.id} className={n.dang_lam_viec ? "" : "opacity-60"}>
                <td>
                  <div className="font-medium text-slate-900">
                    {n.ho_ten}
                    {n.id === nd.id && <span className="text-xs font-normal text-slate-500"> (bạn)</span>}
                  </div>
                  {n.chuyen_mon && <div className="text-xs text-slate-500">{n.chuyen_mon}</div>}
                </td>
                <td className="whitespace-nowrap">
                  {NHAN_VAI_TRO[n.vai_tro]}
                  {n.la_ban_thoi_gian && <div className="text-xs text-slate-500">Bán thời gian</div>}
                  {!n.dang_lam_viec && <Nhan>Đã nghỉ</Nhan>}
                </td>
                <td className="text-sm">
                  {n.so_dien_thoai ?? "—"}
                  {n.email && <div className="text-xs text-slate-500">{n.email}</div>}
                </td>
                <td className="text-sm">
                  {n.tai_khoan ? (
                    <>
                      <span className="font-mono">{n.tai_khoan.ten_dang_nhap}</span>
                      {n.tai_khoan.bi_khoa && <Nhan mau="ml-1 bg-rose-50 text-rose-700 ring-rose-200">Bị khóa</Nhan>}
                      <div className="text-xs text-slate-500">
                        {n.tai_khoan.lan_dang_nhap_cuoi ? `Đăng nhập ${dinhDangThoiDiem(n.tai_khoan.lan_dang_nhap_cuoi)}` : "Chưa đăng nhập"}
                      </div>
                    </>
                  ) : (
                    <span className="text-slate-400">Chưa có</span>
                  )}
                </td>
                <td>
                  <div className="flex justify-end gap-1">
                    <Nut nho kieu="phu" onClick={() => setTaiKhoan(n)}>
                      Tài khoản
                    </Nut>
                    <Nut nho kieu="nhat" onClick={() => setSua(n)}>
                      Sửa
                    </Nut>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {sua && <HopThoaiNhanVien nv={sua === "moi" ? null : sua} dong={() => setSua(null)} xong={xong} />}
      {taiKhoan && <HopThoaiTaiKhoan nv={taiKhoan} laToi={taiKhoan.id === nd.id} dong={() => setTaiKhoan(null)} xong={xong} />}
    </>
  );
}

function HopThoaiNhanVien({ nv, dong, xong }: { nv: NhanVien | null; dong: () => void; xong: () => void }) {
  const tb = useThongBao();
  const [gt, setGt] = useState({
    ho_ten: nv?.ho_ten ?? "",
    vai_tro: nv?.vai_tro ?? "le_tan",
    so_dien_thoai: nv?.so_dien_thoai ?? "",
    email: nv?.email ?? "",
    chuyen_mon: nv?.chuyen_mon ?? "",
    la_ban_thoi_gian: nv?.la_ban_thoi_gian ?? false,
    ngay_vao_lam: nv?.ngay_vao_lam ?? "",
    dang_lam_viec: nv?.dang_lam_viec ?? true,
  });
  const [loi, setLoi] = useState<Record<string, string>>({});
  const [dangGui, setDangGui] = useState(false);
  const doi = (k: keyof typeof gt) => (e: { target: { value: string } }) => setGt((c) => ({ ...c, [k]: e.target.value }));

  const gui = async (e: FormEvent) => {
    e.preventDefault();
    const kq = nhanVienSchema.safeParse(gt);
    if (!kq.success) {
      setLoi(Object.fromEntries(kq.error.issues.map((i) => [i.path.join("."), i.message])));
      return;
    }
    setDangGui(true);
    try {
      await goiApi(nv ? `/nhan-vien/${nv.id}` : "/nhan-vien", nv ? "PATCH" : "POST", kq.data);
      tb.thanhCong(nv ? "Đã lưu nhân viên" : "Đã thêm nhân viên — tạo tài khoản để đăng nhập");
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
    <HopThoai mo dong={dong} tieuDe={nv ? `Sửa: ${nv.ho_ten}` : "Thêm nhân viên"}>
      <form onSubmit={gui} noValidate className="grid gap-3 sm:grid-cols-2">
        <Truong nhan="Họ tên" batBuoc loi={loi.ho_ten} className="sm:col-span-2">
          {(id) => <input id={id} className="o-nhap" value={gt.ho_ten} onChange={doi("ho_ten")} />}
        </Truong>
        <Truong nhan="Vai trò" batBuoc loi={loi.vai_tro}>
          {(id) => (
            <select id={id} className="o-nhap" value={gt.vai_tro} onChange={doi("vai_tro")}>
              {VAI_TRO.map((v) => (
                <option key={v} value={v}>
                  {NHAN_VAI_TRO[v]}
                </option>
              ))}
            </select>
          )}
        </Truong>
        <Truong nhan="Ngày vào làm" loi={loi.ngay_vao_lam}>
          {(id) => <input id={id} type="date" className="o-nhap" value={gt.ngay_vao_lam} onChange={doi("ngay_vao_lam")} />}
        </Truong>
        <Truong nhan="Số điện thoại" loi={loi.so_dien_thoai}>
          {(id) => <input id={id} inputMode="tel" className="o-nhap" value={gt.so_dien_thoai} onChange={doi("so_dien_thoai")} />}
        </Truong>
        <Truong nhan="Email" loi={loi.email}>
          {(id) => <input id={id} type="email" className="o-nhap" value={gt.email} onChange={doi("email")} />}
        </Truong>
        {gt.vai_tro === "bac_si" && (
          <Truong nhan="Chuyên môn" className="sm:col-span-2">
            {(id) => <input id={id} className="o-nhap" value={gt.chuyen_mon} onChange={doi("chuyen_mon")} />}
          </Truong>
        )}
        <div className="flex flex-col gap-2 text-sm text-slate-700 sm:col-span-2">
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={gt.la_ban_thoi_gian} onChange={(e) => setGt((c) => ({ ...c, la_ban_thoi_gian: e.target.checked }))} />
            Bán thời gian
          </label>
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={gt.dang_lam_viec} onChange={(e) => setGt((c) => ({ ...c, dang_lam_viec: e.target.checked }))} />
            Đang làm việc (bỏ chọn khi nghỉ việc — hồ sơ cũ vẫn giữ)
          </label>
        </div>
        <div className="flex justify-end gap-2 sm:col-span-2">
          <Nut kieu="phu" onClick={dong}>
            Thôi
          </Nut>
          <Nut type="submit" dangXuLy={dangGui}>
            {nv ? "Lưu" : "Thêm"}
          </Nut>
        </div>
      </form>
    </HopThoai>
  );
}

function HopThoaiTaiKhoan({ nv, laToi, dong, xong }: { nv: NhanVien; laToi: boolean; dong: () => void; xong: () => void }) {
  const tb = useThongBao();
  const [tenDangNhap, setTenDangNhap] = useState("");
  const [matKhau, setMatKhau] = useState("");
  const [loi, setLoi] = useState<Record<string, string>>({});
  const [dangGui, setDangGui] = useState<string | null>(null);
  const tk = nv.tai_khoan;

  const gui = async (ten: string, body: Record<string, unknown>, thongBao: string) => {
    const kq = (tk ? taiKhoanSuaSchema : taiKhoanTaoSchema).safeParse(body);
    if (!kq.success) {
      setLoi(Object.fromEntries(kq.error.issues.map((i) => [i.path.join(".") || "mat_khau", i.message])));
      return;
    }
    setDangGui(ten);
    try {
      await goiApi(`/nhan-vien/${nv.id}/tai-khoan`, tk ? "PATCH" : "POST", kq.data);
      tb.thanhCong(thongBao);
      xong();
      dong();
    } catch (err) {
      setLoi(loiTheoTruong(err));
      tb.loi(err);
    } finally {
      setDangGui(null);
    }
  };

  return (
    <HopThoai mo dong={dong} tieuDe={`Tài khoản: ${nv.ho_ten}`}>
      <form
        noValidate
        className="flex flex-col gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          if (tk) gui("mk", { mat_khau: matKhau }, "Đã đặt lại mật khẩu");
          else gui("tao", { ten_dang_nhap: tenDangNhap, mat_khau: matKhau }, "Đã tạo tài khoản");
        }}
      >
        {tk ? (
          <p className="text-sm text-slate-600">
            Tên đăng nhập: <b className="font-mono">{tk.ten_dang_nhap}</b>
            {tk.bi_khoa && <Nhan mau="ml-2 bg-rose-50 text-rose-700 ring-rose-200">Bị khóa</Nhan>}
          </p>
        ) : (
          <Truong nhan="Tên đăng nhập" batBuoc loi={loi.ten_dang_nhap} goiY="VD: bs.an, letan.em">
            {(id) => <input id={id} className="o-nhap font-mono" autoComplete="off" value={tenDangNhap} onChange={(e) => setTenDangNhap(e.target.value.toLowerCase())} />}
          </Truong>
        )}
        <Truong nhan={tk ? "Mật khẩu mới" : "Mật khẩu"} batBuoc loi={loi.mat_khau} goiY="Ít nhất 8 ký tự, có cả chữ và số. Báo riêng cho nhân viên.">
          {(id) => <input id={id} type="password" autoComplete="new-password" className="o-nhap" value={matKhau} onChange={(e) => setMatKhau(e.target.value)} />}
        </Truong>
        <div className="flex flex-wrap justify-end gap-2">
          {tk && !laToi && (
            <Nut
              kieu={tk.bi_khoa ? "phu" : "nguy-hiem"}
              className="mr-auto"
              dangXuLy={dangGui === "khoa"}
              onClick={() => gui("khoa", { bi_khoa: !tk.bi_khoa }, tk.bi_khoa ? "Đã mở khóa tài khoản" : "Đã khóa tài khoản — có hiệu lực ngay")}
            >
              {tk.bi_khoa ? "Mở khóa" : "Khóa tài khoản"}
            </Nut>
          )}
          <Nut kieu="phu" onClick={dong}>
            Thôi
          </Nut>
          <Nut type="submit" dangXuLy={dangGui === "mk" || dangGui === "tao"}>
            {tk ? "Đặt lại mật khẩu" : "Tạo tài khoản"}
          </Nut>
        </div>
      </form>
    </HopThoai>
  );
}

/** UC30 — ghế điều trị */
export function QuanLyGhe() {
  const tb = useThongBao();
  const { data, error, isLoading, mutate } = useApi<Ghe[]>("/ghe");
  const { mutate: lamMoiDanhMuc } = useDanhMuc();
  const [sua, setSua] = useState<Ghe | "moi" | null>(null);
  const [gt, setGt] = useState({ ten: "", ghi_chu: "", dang_hoat_dong: true });
  const [loi, setLoi] = useState<Record<string, string>>({});
  const [dangGui, setDangGui] = useState(false);

  if (error) return <KhungLoi loi={error} thuLai={() => mutate()} />;
  if (isLoading || !data) return <DangTai />;

  const mo = (g: Ghe | "moi") => {
    setSua(g);
    setLoi({});
    setGt(g === "moi" ? { ten: `Ghế ${data.length + 1}`, ghi_chu: "", dang_hoat_dong: true } : { ten: g.ten, ghi_chu: g.ghi_chu ?? "", dang_hoat_dong: g.dang_hoat_dong });
  };

  const gui = async (e: FormEvent) => {
    e.preventDefault();
    const kq = gheSchema.safeParse(gt);
    if (!kq.success) {
      setLoi(Object.fromEntries(kq.error.issues.map((i) => [i.path.join("."), i.message])));
      return;
    }
    setDangGui(true);
    try {
      await goiApi(sua && sua !== "moi" ? `/ghe/${sua.id}` : "/ghe", sua && sua !== "moi" ? "PATCH" : "POST", kq.data);
      tb.thanhCong("Đã lưu ghế");
      mutate();
      lamMoiDanhMuc();
      setSua(null);
    } catch (err) {
      setLoi(loiTheoTruong(err));
      tb.loi(err);
    } finally {
      setDangGui(false);
    }
  };

  return (
    <>
      <div className="mb-3 flex justify-end">
        <Nut onClick={() => mo("moi")}>+ Ghế</Nut>
      </div>
      <ul className="grid gap-2 sm:grid-cols-3">
        {data.map((g) => (
          <li key={g.id} className={`the flex items-center gap-3 p-3 ${g.dang_hoat_dong ? "" : "opacity-60"}`}>
            <div className="min-w-0 flex-1">
              <div className="font-medium text-slate-900">{g.ten}</div>
              <div className="text-xs text-slate-500">{g.dang_hoat_dong ? (g.ghi_chu ?? "Đang hoạt động") : "Tạm ngừng"}</div>
            </div>
            <Nut nho kieu="nhat" onClick={() => mo(g)}>
              Sửa
            </Nut>
          </li>
        ))}
      </ul>
      {sua && (
        <HopThoai mo dong={() => setSua(null)} tieuDe={sua === "moi" ? "Thêm ghế" : `Sửa ${sua.ten}`}>
          <form onSubmit={gui} noValidate className="flex flex-col gap-3">
            <Truong nhan="Tên ghế" batBuoc loi={loi.ten}>
              {(id) => <input id={id} className="o-nhap" value={gt.ten} onChange={(e) => setGt((c) => ({ ...c, ten: e.target.value }))} />}
            </Truong>
            <Truong nhan="Ghi chú">
              {(id) => <input id={id} className="o-nhap" value={gt.ghi_chu} onChange={(e) => setGt((c) => ({ ...c, ghi_chu: e.target.value }))} />}
            </Truong>
            <label className="flex items-center gap-2 text-sm text-slate-700">
              <input type="checkbox" checked={gt.dang_hoat_dong} onChange={(e) => setGt((c) => ({ ...c, dang_hoat_dong: e.target.checked }))} />
              Đang hoạt động (ngừng ghế khi bảo trì — phải chuyển lịch hẹn sang ghế khác trước)
            </label>
            <div className="flex justify-end gap-2">
              <Nut kieu="phu" onClick={() => setSua(null)}>
                Thôi
              </Nut>
              <Nut type="submit" dangXuLy={dangGui}>
                Lưu
              </Nut>
            </div>
          </form>
        </HopThoai>
      )}
    </>
  );
}
