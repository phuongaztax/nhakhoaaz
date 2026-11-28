import { Suspense } from "react";
import { KhungUngDung } from "@/components/khung-ung-dung";
import { DangTai } from "@/components/ui";

export default function LayoutUngDung({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<DangTai />}>
      <KhungUngDung>{children}</KhungUngDung>
    </Suspense>
  );
}
