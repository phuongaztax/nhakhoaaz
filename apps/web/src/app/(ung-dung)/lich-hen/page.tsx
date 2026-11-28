import type { Metadata } from "next";
import { Suspense } from "react";
import { DangTai } from "@/components/ui";
import { LichHenNgay } from "./lich-hen-ngay";

export const metadata: Metadata = { title: "Lịch hẹn" };

export default function TrangLichHen() {
  return (
    <Suspense fallback={<DangTai />}>
      <LichHenNgay />
    </Suspense>
  );
}
