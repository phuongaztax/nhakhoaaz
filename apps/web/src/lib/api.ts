import type { LoiApi } from "@nhakhoa/shared";
import useSWR, { type SWRConfiguration } from "swr";

export class LoiGoiApi extends Error {
  constructor(
    public readonly status: number,
    message: string,
    public readonly loi?: LoiApi["loi"],
  ) {
    super(message);
  }
}

type PhuongThuc = "GET" | "POST" | "PATCH" | "PUT" | "DELETE";

/** Gọi API NestJS qua rewrite /api/* (cùng origin → cookie phiên tự gửi kèm). FormData gửi nguyên dạng multipart. */
export async function goiApi<T>(duongDan: string, phuongThuc: PhuongThuc = "GET", body?: unknown): Promise<T> {
  let res: Response;
  const laForm = body instanceof FormData;
  try {
    res = await fetch(`/api${duongDan}`, {
      method: phuongThuc,
      headers: body === undefined || laForm ? undefined : { "Content-Type": "application/json" },
      body: body === undefined ? undefined : laForm ? body : JSON.stringify(body),
      credentials: "same-origin",
    });
  } catch {
    throw new LoiGoiApi(0, "Không kết nối được máy chủ. Kiểm tra API đã chạy chưa.");
  }
  if (res.status === 204) return undefined as T;

  const data = (await res.json().catch(() => null)) as (T & LoiApi) | null;
  if (!res.ok) {
    if (res.status === 401 && !duongDan.startsWith("/auth/dang-nhap") && typeof window !== "undefined") {
      const tiep = window.location.pathname + window.location.search;
      // Phiên hết hạn: tải lại hẳn trang đăng nhập (hàm này chạy ngoài React, không có router)
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination
      window.location.href = `/dang-nhap?tiep=${encodeURIComponent(tiep)}`;
    }
    throw new LoiGoiApi(res.status, data?.message ?? `Lỗi ${res.status}`, data?.loi);
  }
  return data as T;
}

/** Đọc dữ liệu bằng SWR; key null = chưa gọi */
export function useApi<T>(duongDan: string | null, cauHinh?: SWRConfiguration<T, LoiGoiApi>) {
  return useSWR<T, LoiGoiApi>(duongDan, (d: string) => goiApi<T>(d), {
    revalidateOnFocus: true,
    shouldRetryOnError: (e) => e.status >= 500,
    ...cauHinh,
  });
}

/** Thông báo lỗi tiếng Việt từ mọi kiểu lỗi */
export function thongBaoLoi(e: unknown): string {
  if (e instanceof LoiGoiApi) return e.message;
  if (e instanceof Error) return e.message;
  return "Có lỗi xảy ra";
}

/** Lỗi theo từng trường (để hiện dưới ô nhập) */
export function loiTheoTruong(e: unknown): Record<string, string> {
  if (!(e instanceof LoiGoiApi) || !e.loi) return {};
  return Object.fromEntries(e.loi.map((l) => [l.path, l.message]));
}
