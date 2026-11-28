import type { Metadata } from "next";
import { Suspense } from "react";
import { DangTai } from "@/components/ui";
import { ThuNgan } from "./thu-ngan";

export const metadata: Metadata = { title: "Thu ngân" };

export default function TrangThuNgan() {
  return (
    <Suspense fallback={<DangTai />}>
      <ThuNgan />
    </Suspense>
  );
}
