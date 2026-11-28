import type { Metadata } from "next";
import { Suspense } from "react";
import { DangTai } from "@/components/ui";
import { HoSoBenhNhan } from "./ho-so";

export const metadata: Metadata = { title: "Hồ sơ bệnh nhân" };

export default function TrangHoSoBenhNhan() {
  return (
    <Suspense fallback={<DangTai />}>
      <HoSoBenhNhan />
    </Suspense>
  );
}
