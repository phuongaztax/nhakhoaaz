import { type NextRequest, NextResponse } from "next/server";

/**
 * Kiểm tra lạc quan: chưa có cookie phiên thì chuyển tới trang đăng nhập.
 * Quyền thật sự do API kiểm tra (JWT + vai trò) ở mọi request.
 */
export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const coPhien = request.cookies.has("nkaz_phien");

  if (!coPhien && pathname !== "/dang-nhap") {
    const url = new URL("/dang-nhap", request.url);
    if (pathname !== "/") url.searchParams.set("tiep", pathname + search);
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = {
  // Bỏ qua API, tài nguyên tĩnh và file có đuôi
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico|.*\\..*).*)"],
};
