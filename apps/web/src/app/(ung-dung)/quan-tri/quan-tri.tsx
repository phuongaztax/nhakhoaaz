"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { TieuDeTrang } from "@/components/ui";
import { BangGia } from "./bang-gia";
import { XepCaTruc } from "./ca-truc";
import { QuanLyGhe, QuanLyNhanVien } from "./nhan-vien";

const CAC_THE = [
  { ma: "ca-truc", nhan: "Ca trực" },
  { ma: "bang-gia", nhan: "Bảng giá & dịch vụ" },
  { ma: "nhan-vien", nhan: "Nhân viên" },
  { ma: "ghe", nhan: "Ghế" },
] as const;
type The = (typeof CAC_THE)[number]["ma"];

/** UC25, UC26, UC30 */
export function QuanTri() {
  const router = useRouter();
  const pathname = usePathname();
  const the = (useSearchParams().get("the") as The | null) ?? "ca-truc";

  return (
    <>
      <TieuDeTrang tieuDe="Quản trị" phu="Xếp ca trực, bảng giá dịch vụ, nhân viên – tài khoản và ghế điều trị" />
      <div role="tablist" className="mb-4 flex gap-1 overflow-x-auto border-b border-slate-200">
        {CAC_THE.map((t) => (
          <button
            key={t.ma}
            role="tab"
            aria-selected={the === t.ma}
            onClick={() => router.replace(`${pathname}?the=${t.ma}`)}
            className={`-mb-px shrink-0 border-b-2 px-3 py-2 text-sm font-medium ${
              the === t.ma ? "border-teal-700 text-teal-800" : "border-transparent text-slate-500 hover:text-slate-800"
            }`}
          >
            {t.nhan}
          </button>
        ))}
      </div>
      {the === "ca-truc" && <XepCaTruc />}
      {the === "bang-gia" && <BangGia />}
      {the === "nhan-vien" && <QuanLyNhanVien />}
      {the === "ghe" && <QuanLyGhe />}
    </>
  );
}
