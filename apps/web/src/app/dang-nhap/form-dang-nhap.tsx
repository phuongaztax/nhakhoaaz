"use client";

import { dangNhapSchema, type NguoiDung } from "@nhakhoa/shared";
import { useRouter, useSearchParams } from "next/navigation";
import { type FormEvent, useState } from "react";
import { trangChuCua } from "@/components/khung-ung-dung";
import { Nut, Truong } from "@/components/ui";
import { goiApi, thongBaoLoi } from "@/lib/api";

export function FormDangNhap() {
  const router = useRouter();
  const tiep = useSearchParams().get("tiep");
  const [loi, setLoi] = useState<string | null>(null);
  const [dangGui, setDangGui] = useState(false);

  const gui = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const kq = dangNhapSchema.safeParse({ ten_dang_nhap: fd.get("ten_dang_nhap"), mat_khau: fd.get("mat_khau") });
    if (!kq.success) return setLoi(kq.error.issues[0].message);
    setDangGui(true);
    setLoi(null);
    try {
      const nd = await goiApi<NguoiDung>("/auth/dang-nhap", "POST", kq.data);
      // Chỉ chuyển tới đường dẫn nội bộ
      router.replace(tiep && tiep.startsWith("/") && !tiep.startsWith("//") ? tiep : trangChuCua(nd));
      router.refresh();
    } catch (err) {
      setLoi(thongBaoLoi(err));
      setDangGui(false);
    }
  };

  return (
    <form onSubmit={gui} className="the flex flex-col gap-4 p-6" noValidate>
      <Truong nhan="Tên đăng nhập">
        {(id) => <input id={id} name="ten_dang_nhap" autoComplete="username" autoFocus className="o-nhap" />}
      </Truong>
      <Truong nhan="Mật khẩu">
        {(id) => <input id={id} name="mat_khau" type="password" autoComplete="current-password" className="o-nhap" />}
      </Truong>
      {loi && (
        <p role="alert" className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">
          {loi}
        </p>
      )}
      <Nut type="submit" dangXuLy={dangGui} className="w-full">
        Đăng nhập
      </Nut>
    </form>
  );
}
