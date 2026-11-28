import type { Metadata } from "next";
import { Suspense } from "react";
import { DangTai } from "@/components/ui";
import { DanhSachBenhNhan } from "./danh-sach";

export const metadata: Metadata = { title: "Bệnh nhân" };

export default function TrangBenhNhan() {
  return (
    <Suspense fallback={<DangTai />}>
      <DanhSachBenhNhan />
    </Suspense>
  );
}
