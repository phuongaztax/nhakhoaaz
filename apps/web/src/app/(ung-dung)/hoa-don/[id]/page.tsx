import type { Metadata } from "next";
import { Suspense } from "react";
import { DangTai } from "@/components/ui";
import { ChiTietHoaDon } from "./chi-tiet";

export const metadata: Metadata = { title: "Hóa đơn" };

export default function TrangHoaDon() {
  return (
    <Suspense fallback={<DangTai />}>
      <ChiTietHoaDon />
    </Suspense>
  );
}
