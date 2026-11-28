"use client";

import { type CanhBaoTonKho, NHAN_VAI_TRO, type NguoiDung, type VaiTro } from "@nhakhoa/shared";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createContext, type ReactNode, use, useContext } from "react";
import { browser } from "react-dom";
import { goiApi, useApi } from "@/lib/api";
import { NguonThongBao } from "./thong-bao";
import { KhungLoi } from "./ui";

const CtxNguoiDung = createContext<NguoiDung | null>(null);

// Lời hứa "đã có người dùng": trang con tạm chờ (suspend) tới khi phiên được tải, để layout
// luôn render trang con (Next.js kiểm tra được instant navigation) mà trang không cần tự kiểm tra null.
let henNguoiDung: { promise: Promise<void>; xong: () => void } | null = null;
function layHen() {
  if (!henNguoiDung) {
    let xong!: () => void;
    const promise = new Promise<void>((r) => (xong = r));
    henNguoiDung = { promise, xong };
  }
  return henNguoiDung;
}

/** Người dùng đang đăng nhập. Chưa tải xong thì component tạm chờ trong <Suspense> gần nhất. */
export function useNguoiDung(): NguoiDung {
  const nd = useContext(CtxNguoiDung);
  // Server không có phiên → báo React phần này chỉ render trong trình duyệt (server gửi fallback
  // và đóng luồng). Trong trình duyệt browser() trả undefined; chờ tới khi /auth/toi tải xong.
  use(browser("Cần phiên đăng nhập trong trình duyệt"));
  // Luôn gọi use() với cùng một promise (React yêu cầu thứ tự use() ổn định giữa các lần render)
  use(layHen().promise);
  return nd as NguoiDung;
}

/** Quản lý làm được mọi việc (GĐ-03) */
export function coQuyen(nd: NguoiDung, ...vaiTro: VaiTro[]) {
  return nd.vai_tro === "quan_ly" || vaiTro.includes(nd.vai_tro);
}

const MENU: { href: string; nhan: string; vaiTro: VaiTro[] }[] = [
  { href: "/kham", nhan: "Khám bệnh", vaiTro: ["bac_si"] },
  { href: "/lich-hen", nhan: "Lịch hẹn", vaiTro: ["le_tan", "bac_si"] },
  { href: "/nhac-lich", nhan: "Nhắc lịch", vaiTro: ["le_tan"] },
  { href: "/benh-nhan", nhan: "Bệnh nhân", vaiTro: ["le_tan", "bac_si"] },
  { href: "/thu-ngan", nhan: "Thu ngân", vaiTro: ["le_tan"] },
  { href: "/bao-cao", nhan: "Báo cáo", vaiTro: ["quan_ly"] },
  { href: "/kho", nhan: "Kho", vaiTro: ["quan_ly"] },
  { href: "/quan-tri", nhan: "Quản trị", vaiTro: ["quan_ly"] },
];

/** Số cảnh báo tồn kho đang mở — chỉ Quản lý (UC28, GĐ-13) */
function useSoCanhBao(nd: NguoiDung | undefined) {
  const { data } = useApi<CanhBaoTonKho[]>(nd?.vai_tro === "quan_ly" ? "/kho/canh-bao" : null, { refreshInterval: 120_000 });
  return data?.length ?? 0;
}

export function trangChuCua(nd: NguoiDung): string {
  return nd.vai_tro === "bac_si" ? "/kham" : nd.vai_tro === "quan_ly" ? "/bao-cao" : "/lich-hen";
}

export function KhungUngDung({ children }: { children: ReactNode }) {
  const { data: nd, error, mutate } = useApi<NguoiDung>("/auth/toi", { revalidateOnFocus: false });
  const pathname = usePathname();
  const router = useRouter();
  const soCanhBao = useSoCanhBao(nd);

  // Giải quyết ngay trong render (idempotent) để trang con không phải chờ thêm một nhịp
  if (nd) layHen().xong();

  if (error) return <div className="p-6"><KhungLoi loi={error} thuLai={() => mutate()} /></div>;

  const dangXuat = async () => {
    await goiApi("/auth/dang-xuat", "POST").catch(() => undefined);
    router.replace("/dang-nhap");
  };

  return (
    <CtxNguoiDung.Provider value={nd ?? null}>
      <NguonThongBao>
        <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur print:hidden">
          <div className="mx-auto flex max-w-7xl items-center gap-4 px-4 py-2.5">
            <Link href={nd ? trangChuCua(nd) : "/"} className="flex shrink-0 items-center gap-2 font-semibold text-teal-800">
              <span className="grid size-8 place-items-center rounded-lg bg-teal-700 text-sm text-white">AZ</span>
              <span className="hidden sm:inline">Nha khoa AZ</span>
            </Link>
            <nav className="-mx-1 flex flex-1 gap-1 overflow-x-auto" aria-label="Chức năng">
              {nd && MENU.filter((m) => coQuyen(nd, ...m.vaiTro)).map((m) => {
                const dangMo = pathname === m.href || pathname.startsWith(`${m.href}/`) ||
                  (m.href === "/thu-ngan" && pathname.startsWith("/hoa-don"));
                return (
                  <Link
                    key={m.href}
                    href={m.href}
                    aria-current={dangMo ? "page" : undefined}
                    className={`shrink-0 rounded-lg px-3 py-1.5 text-sm font-medium ${
                      dangMo ? "bg-teal-50 text-teal-800" : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                    }`}
                  >
                    {m.nhan}
                    {m.href === "/kho" && soCanhBao > 0 && (
                      <span className="ml-1 rounded-full bg-rose-600 px-1.5 text-xs text-white" aria-label={`${soCanhBao} cảnh báo`}>
                        {soCanhBao}
                      </span>
                    )}
                  </Link>
                );
              })}
            </nav>
            <div className="flex shrink-0 items-center gap-3">
              {nd && (
                <div className="hidden text-right leading-tight md:block">
                  <div className="text-sm font-medium text-slate-800">{nd.ho_ten}</div>
                  <div className="text-xs text-slate-500">{NHAN_VAI_TRO[nd.vai_tro]}</div>
                </div>
              )}
              <button
                type="button"
                onClick={dangXuat}
                className="rounded-lg px-2.5 py-1.5 text-sm text-slate-600 hover:bg-slate-100 hover:text-slate-900"
              >
                Đăng xuất
              </button>
            </div>
          </div>
        </header>
        <main className="mx-auto max-w-7xl px-4 py-5">{children}</main>
      </NguonThongBao>
    </CtxNguoiDung.Provider>
  );
}
