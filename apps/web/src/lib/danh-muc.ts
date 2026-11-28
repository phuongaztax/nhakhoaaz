import type { DanhMuc } from "@nhakhoa/shared";
import { useApi } from "./api";

/** Danh mục (bác sĩ, ghế, dịch vụ, lý do hủy, thuốc) — ít thay đổi, không tải lại khi focus */
export function useDanhMuc() {
  return useApi<DanhMuc>("/danh-muc", { revalidateOnFocus: false, dedupingInterval: 60_000 });
}
