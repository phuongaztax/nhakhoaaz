"use client";

import { useState } from "react";

// Sơ đồ răng theo ký hiệu FDI, nhìn từ phía bác sĩ: hàng trên 18→11 | 21→28, hàng dưới 48→41 | 31→38
const VINH_VIEN = {
  tren: [[18, 17, 16, 15, 14, 13, 12, 11], [21, 22, 23, 24, 25, 26, 27, 28]],
  duoi: [[48, 47, 46, 45, 44, 43, 42, 41], [31, 32, 33, 34, 35, 36, 37, 38]],
};
const SUA = {
  tren: [[55, 54, 53, 52, 51], [61, 62, 63, 64, 65]],
  duoi: [[85, 84, 83, 82, 81], [71, 72, 73, 74, 75]],
};

function HangRang({ ben, giaTri, doi }: { ben: number[][]; giaTri?: number; doi: (r: number) => void }) {
  return (
    <div className="flex justify-center gap-2">
      {ben.map((nua, i) => (
        <div key={i} className={`flex gap-0.5 ${i === 0 ? "border-r-2 border-slate-300 pr-2" : ""}`}>
          {nua.map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => doi(r)}
              aria-pressed={giaTri === r}
              aria-label={`Răng ${r}`}
              className={`h-8 w-7 rounded-md text-xs font-medium sm:w-8 ${
                giaTri === r ? "bg-teal-700 text-white" : "bg-slate-100 text-slate-700 hover:bg-teal-100"
              }`}
            >
              {r}
            </button>
          ))}
        </div>
      ))}
    </div>
  );
}

export function ChonRang({
  giaTri,
  doi,
  macDinhRangSua = false,
}: {
  giaTri?: number;
  doi: (soRang: number) => void;
  macDinhRangSua?: boolean;
}) {
  const [rangSua, setRangSua] = useState(macDinhRangSua || (giaTri !== undefined && giaTri >= 51));
  const so = rangSua ? SUA : VINH_VIEN;

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center justify-between text-xs text-slate-500">
        <span>Hàm trên</span>
        <label className="flex items-center gap-1.5">
          <input type="checkbox" checked={rangSua} onChange={(e) => setRangSua(e.target.checked)} className="accent-teal-700" />
          Răng sữa
        </label>
      </div>
      <div className="overflow-x-auto">
        <div className="flex min-w-max flex-col gap-1.5">
          <HangRang ben={so.tren} giaTri={giaTri} doi={doi} />
          <div className="border-t border-dashed border-slate-300" />
          <HangRang ben={so.duoi} giaTri={giaTri} doi={doi} />
        </div>
      </div>
      <div className="text-xs text-slate-500">Hàm dưới · Bên phải bệnh nhân ở bên trái sơ đồ</div>
    </div>
  );
}
