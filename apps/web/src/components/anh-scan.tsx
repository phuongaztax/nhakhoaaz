"use client";

import { ANH_SCAN_KIEU, ANH_SCAN_TOI_DA_MB, type BenhNhan } from "@nhakhoa/shared";
import { useRef, useState } from "react";
import { goiApi } from "@/lib/api";
import { coQuyen, useNguoiDung } from "./khung-ung-dung";
import { useThongBao } from "./thong-bao";
import { Nut } from "./ui";

/** Ảnh scan phiếu giấy (UC10): xem (mọi vai trò) và tải lên / thay (lễ tân) */
export function AnhScan({ benhNhan, capNhat }: { benhNhan: Pick<BenhNhan, "id" | "co_anh_scan">; capNhat: () => void }) {
  const nd = useNguoiDung();
  const tb = useThongBao();
  const ref = useRef<HTMLInputElement>(null);
  const [dangTai, setDangTai] = useState(false);

  const chon = async (file: File | undefined) => {
    if (!file) return;
    if (file.size > ANH_SCAN_TOI_DA_MB * 1024 * 1024) {
      tb.loi(new Error(`File quá lớn (tối đa ${ANH_SCAN_TOI_DA_MB} MB)`));
      return;
    }
    const fd = new FormData();
    fd.append("file", file);
    setDangTai(true);
    try {
      await goiApi<BenhNhan>(`/benh-nhan/${benhNhan.id}/anh-scan`, "POST", fd);
      tb.thanhCong("Đã lưu ảnh scan hồ sơ giấy");
      capNhat();
    } catch (e) {
      tb.loi(e);
    } finally {
      setDangTai(false);
      if (ref.current) ref.current.value = "";
    }
  };

  return (
    <span className="mt-1 flex flex-wrap items-center gap-2">
      {benhNhan.co_anh_scan && (
        <a
          href={`/api/benh-nhan/${benhNhan.id}/anh-scan`}
          target="_blank"
          rel="noopener"
          className="text-sm text-teal-800 hover:underline"
        >
          Xem ảnh scan
        </a>
      )}
      {coQuyen(nd, "le_tan") && (
        <>
          <input
            ref={ref}
            type="file"
            accept={ANH_SCAN_KIEU.join(",")}
            className="sr-only"
            aria-label="Chọn ảnh scan hồ sơ giấy"
            onChange={(e) => chon(e.target.files?.[0])}
          />
          <Nut kieu="nhat" nho dangXuLy={dangTai} onClick={() => ref.current?.click()}>
            {benhNhan.co_anh_scan ? "Thay ảnh scan" : "Tải ảnh scan"}
          </Nut>
        </>
      )}
    </span>
  );
}
