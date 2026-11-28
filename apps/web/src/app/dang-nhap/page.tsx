import type { Metadata } from "next";
import { Suspense } from "react";
import { DangTai } from "@/components/ui";
import { FormDangNhap } from "./form-dang-nhap";

export const metadata: Metadata = { title: "Đăng nhập" };

export default function TrangDangNhap() {
  return (
    <div className="grid min-h-dvh place-items-center px-4 py-10">
      <div className="w-full max-w-sm">
        <div className="mb-6 text-center">
          <div className="mx-auto mb-3 grid size-12 place-items-center rounded-xl bg-teal-700 text-lg font-semibold text-white">
            AZ
          </div>
          <h1 className="text-xl font-semibold text-slate-900">Nha khoa AZ</h1>
          <p className="mt-1 text-sm text-slate-500">Đăng nhập để vào hệ thống quản lý phòng khám</p>
        </div>
        <Suspense fallback={<DangTai />}>
          <FormDangNhap />
        </Suspense>
      </div>
    </div>
  );
}
