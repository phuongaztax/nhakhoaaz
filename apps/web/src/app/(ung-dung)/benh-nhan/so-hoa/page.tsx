import type { Metadata } from "next";
import { Suspense } from "react";
import { DangTai } from "@/components/ui";
import { SoHoaHoSo } from "./so-hoa";

export const metadata: Metadata = { title: "Số hóa hồ sơ giấy" };

export default function TrangSoHoa() {
  return (
    <Suspense fallback={<DangTai />}>
      <SoHoaHoSo />
    </Suspense>
  );
}
