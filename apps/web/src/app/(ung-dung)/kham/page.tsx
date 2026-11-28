import type { Metadata } from "next";
import { Suspense } from "react";
import { DangTai } from "@/components/ui";
import { HangChoKham } from "./hang-cho";

export const metadata: Metadata = { title: "Khám bệnh" };

export default function TrangKham() {
  return (
    <Suspense fallback={<DangTai />}>
      <HangChoKham />
    </Suspense>
  );
}
