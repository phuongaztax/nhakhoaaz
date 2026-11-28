import type { Metadata } from "next";
import { Suspense } from "react";
import { DangTai } from "@/components/ui";
import { Kho } from "./kho";

export const metadata: Metadata = { title: "Kho" };

export default function TrangKho() {
  return (
    <Suspense fallback={<DangTai />}>
      <Kho />
    </Suspense>
  );
}
