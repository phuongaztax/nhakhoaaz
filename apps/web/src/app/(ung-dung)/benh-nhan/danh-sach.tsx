"use client";

import type { BenhNhanTimKiem } from "@nhakhoa/shared";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { DongBenhNhan, FormBenhNhan, useTuKhoaTre } from "@/components/benh-nhan";
import { coQuyen, useNguoiDung } from "@/components/khung-ung-dung";
import { DangTai, HopThoai, KhungLoi, Nut, Rong, TieuDeTrang } from "@/components/ui";
import { useApi } from "@/lib/api";

export function DanhSachBenhNhan() {
  const nd = useNguoiDung();
  const router = useRouter();
  const pathname = usePathname();
  const qUrl = useSearchParams().get("q") ?? "";
  const [tuKhoa, setTuKhoa] = useState(qUrl);
  const [them, setThem] = useState(false);
  const q = useTuKhoaTre(tuKhoa.trim());

  // Giữ từ khóa trên URL để quay lại không mất kết quả
  useEffect(() => {
    if (q !== qUrl) router.replace(q ? `${pathname}?q=${encodeURIComponent(q)}` : pathname);
  }, [q, qUrl, pathname, router]);

  const { data, error, isLoading, mutate } = useApi<BenhNhanTimKiem[]>(
    q.length >= 2 ? `/benh-nhan?q=${encodeURIComponent(q)}` : null,
  );

  return (
    <>
      <TieuDeTrang
        tieuDe="Bệnh nhân"
        phu="Nhận biết bệnh nhân bằng số điện thoại — một số có thể dùng chung cho nhiều người"
        hanhDong={
          coQuyen(nd, "le_tan") && (
            <>
              <Link href="/benh-nhan/so-hoa" className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-800 hover:bg-slate-50">
                Số hóa hồ sơ giấy
              </Link>
              <Nut onClick={() => setThem(true)}>+ Thêm bệnh nhân</Nut>
            </>
          )
        }
      />
      <div className="the p-4">
        <input
          className="o-nhap text-base"
          value={tuKhoa}
          onChange={(e) => setTuKhoa(e.target.value)}
          placeholder="Số điện thoại, họ tên (không dấu cũng được) hoặc mã BN…"
          aria-label="Tìm bệnh nhân"
          autoFocus
        />
        <div className="mt-3">
          {q.length < 2 ? (
            <Rong>Nhập ít nhất 2 ký tự để tìm.</Rong>
          ) : error ? (
            <KhungLoi loi={error} thuLai={() => mutate()} />
          ) : isLoading || !data ? (
            <DangTai chu="Đang tìm…" />
          ) : data.length === 0 ? (
            <Rong>Không tìm thấy bệnh nhân.</Rong>
          ) : (
            <ul className="divide-y divide-slate-100">
              {data.map((bn) => (
                <li key={bn.id}>
                  <Link href={`/benh-nhan/${bn.id}`} className="flex items-center gap-3 rounded-lg px-2 py-2.5 hover:bg-slate-50">
                    <DongBenhNhan bn={bn} />
                    <span aria-hidden className="text-slate-400">›</span>
                  </Link>
                </li>
              ))}
              {data.length === 30 && <li className="pt-2 text-xs text-slate-500">Chỉ hiện 30 kết quả đầu — gõ cụ thể hơn để thu hẹp.</li>}
            </ul>
          )}
        </div>
      </div>
      <HopThoai mo={them} dong={() => setThem(false)} tieuDe="Thêm bệnh nhân" rong="max-w-2xl">
        <FormBenhNhan goiYTim={tuKhoa} huy={() => setThem(false)} xong={(bn) => router.push(`/benh-nhan/${bn.id}`)} />
      </HopThoai>
    </>
  );
}
