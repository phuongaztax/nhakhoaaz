import type { Metadata } from "next";
import { Suspense } from "react";
import { DangTai } from "@/components/ui";
import { PhieuDieuTri } from "./phieu";

export const metadata: Metadata = { title: "Phiếu điều trị" };

export default function TrangPhieu() {
  return (
    <Suspense fallback={<DangTai />}>
      <PhieuDieuTri />
    </Suspense>
  );
}
