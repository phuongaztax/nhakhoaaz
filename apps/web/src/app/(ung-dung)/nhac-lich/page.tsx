import type { Metadata } from "next";
import { Suspense } from "react";
import { DangTai } from "@/components/ui";
import { NhacLich } from "./nhac-lich";

export const metadata: Metadata = { title: "Nhắc lịch" };

export default function TrangNhacLich() {
  return (
    <Suspense fallback={<DangTai />}>
      <NhacLich />
    </Suspense>
  );
}
