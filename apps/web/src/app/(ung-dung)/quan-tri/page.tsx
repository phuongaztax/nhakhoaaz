import type { Metadata } from "next";
import { Suspense } from "react";
import { DangTai } from "@/components/ui";
import { QuanTri } from "./quan-tri";

export const metadata: Metadata = { title: "Quản trị" };

export default function TrangQuanTri() {
  return (
    <Suspense fallback={<DangTai />}>
      <QuanTri />
    </Suspense>
  );
}
