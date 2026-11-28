"use client";

import { createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { thongBaoLoi } from "@/lib/api";

interface ThongBao {
  id: number;
  loai: "ok" | "loi";
  noiDung: string;
}

interface Api {
  thanhCong: (noiDung: string) => void;
  loi: (e: unknown) => void;
}

const Ctx = createContext<Api | null>(null);

export function useThongBao(): Api {
  const v = useContext(Ctx);
  if (!v) throw new Error("useThongBao phải nằm trong <NguonThongBao>");
  return v;
}

let dem = 0;

export function NguonThongBao({ children }: { children: ReactNode }) {
  const [ds, setDs] = useState<ThongBao[]>([]);
  const ref = useRef<HTMLDivElement>(null);

  // Hộp thoại <dialog> mở dạng modal nằm ở "top layer" và che mọi thứ khác. Khung thông báo là
  // popover: mỗi lần có thông báo mới thì mở lại để nó lên trên cùng (trên cả hộp thoại đang mở).
  useEffect(() => {
    const el = ref.current;
    if (!el?.showPopover) return;
    if (el.matches(":popover-open")) el.hidePopover();
    if (ds.length) el.showPopover();
  }, [ds]);

  const them = useCallback((loai: ThongBao["loai"], noiDung: string) => {
    const id = ++dem;
    setDs((cu) => [...cu, { id, loai, noiDung }]);
    setTimeout(() => setDs((cu) => cu.filter((t) => t.id !== id)), loai === "loi" ? 6000 : 3000);
  }, []);

  const api = useMemo<Api>(
    () => ({ thanhCong: (n) => them("ok", n), loi: (e) => them("loi", thongBaoLoi(e)) }),
    [them],
  );

  return (
    <Ctx.Provider value={api}>
      {children}
      <div
        ref={ref}
        popover="manual"
        aria-live="polite"
        className="pointer-events-none fixed inset-x-0 top-auto bottom-4 z-50 m-0 hidden h-auto w-full max-w-none flex-col items-center gap-2 overflow-visible border-0 bg-transparent px-4 py-0 open:flex"
      >
        {ds.map((t) => (
          <div
            key={t.id}
            role={t.loai === "loi" ? "alert" : "status"}
            className={`pointer-events-auto max-w-md rounded-lg px-4 py-2.5 text-sm font-medium shadow-lg ${
              t.loai === "ok" ? "bg-slate-900 text-white" : "bg-rose-600 text-white"
            }`}
          >
            {t.noiDung}
          </div>
        ))}
      </div>
    </Ctx.Provider>
  );
}
