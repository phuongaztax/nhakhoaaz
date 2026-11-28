import type { Metadata } from "next";
import { Suspense } from "react";
import { DangTai } from "@/components/ui";
import { BaoCao } from "./bao-cao";

export const metadata: Metadata = { title: "Báo cáo" };

export default function TrangBaoCao() {
  return (
    <Suspense fallback={<DangTai />}>
      <BaoCao />
    </Suspense>
  );
}
