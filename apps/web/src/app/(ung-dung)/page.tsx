"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { trangChuCua, useNguoiDung } from "@/components/khung-ung-dung";
import { DangTai } from "@/components/ui";

/** Trang chủ: chuyển tới màn hình chính theo vai trò */
export default function TrangChu() {
  const nd = useNguoiDung();
  const router = useRouter();
  useEffect(() => {
    router.replace(trangChuCua(nd));
  }, [nd, router]);
  return <DangTai />;
}
