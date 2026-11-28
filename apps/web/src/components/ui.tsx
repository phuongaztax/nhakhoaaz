"use client";

import { NHAN_TRANG_THAI_LICH_HEN, type TrangThaiLichHen } from "@nhakhoa/shared";
import { type ButtonHTMLAttributes, type ReactNode, useEffect, useId, useRef } from "react";

// ---------------------------------------------------------------------
// Nút
// ---------------------------------------------------------------------
type KieuNut = "chinh" | "phu" | "nguy-hiem" | "nhat";
const LOP_NUT: Record<KieuNut, string> = {
  chinh: "bg-teal-700 text-white hover:bg-teal-800 disabled:bg-teal-700/50",
  phu: "border border-slate-300 bg-white text-slate-800 hover:bg-slate-50 disabled:text-slate-400",
  "nguy-hiem": "bg-rose-600 text-white hover:bg-rose-700 disabled:bg-rose-600/50",
  nhat: "text-teal-800 hover:bg-teal-50 disabled:text-slate-400",
};

export function Nut({
  kieu = "chinh",
  dangXuLy,
  nho,
  className = "",
  children,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { kieu?: KieuNut; dangXuLy?: boolean; nho?: boolean }) {
  return (
    <button
      type="button"
      {...props}
      disabled={props.disabled || dangXuLy}
      className={`inline-flex items-center justify-center gap-1.5 rounded-lg font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600 disabled:cursor-not-allowed ${
        nho ? "px-2.5 py-1 text-xs" : "px-3.5 py-2 text-sm"
      } ${LOP_NUT[kieu]} ${className}`}
    >
      {dangXuLy && <Xoay />}
      {children}
    </button>
  );
}

export function Xoay({ lon }: { lon?: boolean }) {
  return (
    <span
      aria-hidden
      className={`inline-block animate-spin rounded-full border-2 border-current border-r-transparent ${lon ? "size-6" : "size-3.5"}`}
    />
  );
}

// ---------------------------------------------------------------------
// Trường nhập liệu có nhãn + lỗi
// ---------------------------------------------------------------------
export function Truong({
  nhan,
  loi,
  goiY,
  batBuoc,
  className = "",
  children,
}: {
  nhan: string;
  loi?: string;
  goiY?: string;
  batBuoc?: boolean;
  className?: string;
  children: (id: string) => ReactNode;
}) {
  const id = useId();
  return (
    <div className={`flex flex-col gap-1 ${className}`}>
      <label htmlFor={id} className="text-sm font-medium text-slate-700">
        {nhan}
        {batBuoc && <span className="text-rose-600"> *</span>}
      </label>
      {children(id)}
      {loi ? (
        <p className="text-xs text-rose-600" role="alert">
          {loi}
        </p>
      ) : (
        goiY && <p className="text-xs text-slate-500">{goiY}</p>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------
// Hộp thoại (dùng <dialog> gốc của trình duyệt: có focus trap, Esc để đóng)
// ---------------------------------------------------------------------
export function HopThoai({
  mo,
  dong,
  tieuDe,
  rong = "max-w-lg",
  children,
}: {
  mo: boolean;
  dong: () => void;
  tieuDe: string;
  rong?: string;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (mo && !d.open) d.showModal();
    if (!mo && d.open) d.close();
  }, [mo]);

  return (
    <dialog
      ref={ref}
      onClose={dong}
      onCancel={(e) => {
        e.preventDefault();
        dong();
      }}
      className={`m-auto w-[calc(100%-2rem)] ${rong} rounded-2xl p-0 shadow-xl backdrop:bg-slate-900/40`}
    >
      {mo && (
        <div className="flex max-h-[90dvh] flex-col">
          <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3">
            <h2 className="text-base font-semibold text-slate-900">{tieuDe}</h2>
            <button
              type="button"
              onClick={dong}
              className="rounded-md p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-800"
              aria-label="Đóng"
            >
              <svg viewBox="0 0 20 20" className="size-5" fill="currentColor" aria-hidden>
                <path d="M6.28 5.22a.75.75 0 0 0-1.06 1.06L8.94 10l-3.72 3.72a.75.75 0 1 0 1.06 1.06L10 11.06l3.72 3.72a.75.75 0 1 0 1.06-1.06L11.06 10l3.72-3.72a.75.75 0 0 0-1.06-1.06L10 8.94 6.28 5.22Z" />
              </svg>
            </button>
          </div>
          <div className="overflow-y-auto px-5 py-4">{children}</div>
        </div>
      )}
    </dialog>
  );
}

// ---------------------------------------------------------------------
// Nhãn trạng thái
// ---------------------------------------------------------------------
const MAU_TRANG_THAI: Record<TrangThaiLichHen, string> = {
  da_dat: "bg-sky-50 text-sky-800 ring-sky-200",
  da_xac_nhan: "bg-indigo-50 text-indigo-800 ring-indigo-200",
  da_den: "bg-amber-50 text-amber-800 ring-amber-300",
  da_kham: "bg-emerald-50 text-emerald-800 ring-emerald-200",
  da_huy: "bg-rose-50 text-rose-700 ring-rose-200",
  khong_den: "bg-slate-100 text-slate-600 ring-slate-300",
};

export function NhanTrangThai({ trangThai }: { trangThai: TrangThaiLichHen }) {
  return <Nhan mau={MAU_TRANG_THAI[trangThai]}>{NHAN_TRANG_THAI_LICH_HEN[trangThai]}</Nhan>;
}

export function Nhan({ mau = "bg-slate-100 text-slate-700 ring-slate-200", children }: { mau?: string; children: ReactNode }) {
  return (
    <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap ring-1 ring-inset ${mau}`}>
      {children}
    </span>
  );
}

// ---------------------------------------------------------------------
// Trạng thái tải / rỗng / lỗi
// ---------------------------------------------------------------------
export function DangTai({ chu = "Đang tải…" }: { chu?: string }) {
  return (
    <div className="flex items-center justify-center gap-2 py-10 text-sm text-slate-500" role="status">
      <Xoay /> {chu}
    </div>
  );
}

export function Rong({ children }: { children: ReactNode }) {
  return <div className="py-8 text-center text-sm text-slate-500">{children}</div>;
}

export function KhungLoi({ loi, thuLai }: { loi: unknown; thuLai?: () => void }) {
  const msg = loi instanceof Error ? loi.message : "Có lỗi xảy ra";
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800" role="alert">
      <span>{msg}</span>
      {thuLai && (
        <Nut kieu="phu" nho onClick={thuLai}>
          Thử lại
        </Nut>
      )}
    </div>
  );
}

export function TieuDeTrang({ tieuDe, phu, hanhDong }: { tieuDe: string; phu?: ReactNode; hanhDong?: ReactNode }) {
  return (
    <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-xl font-semibold text-slate-900">{tieuDe}</h1>
        {phu && <div className="mt-0.5 text-sm text-slate-500">{phu}</div>}
      </div>
      {hanhDong && <div className="flex flex-wrap items-center gap-2 print:hidden">{hanhDong}</div>}
    </div>
  );
}
