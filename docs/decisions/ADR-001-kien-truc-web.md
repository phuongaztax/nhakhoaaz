# ADR-001 — Kiến trúc web giai đoạn 1

- **Ngày:** 28/11/2026
- **Trạng thái:** Đã chấp nhận
- **Phạm vi:** Luồng khám cốt lõi, chạy local

## Bối cảnh
Database `NhaKhoaAZ` (PostgreSQL 17) đã có đầy đủ ràng buộc, trigger, hàm và view báo cáo cho toàn bộ 30 use case.
Cần một ứng dụng web cho lễ tân, bác sĩ, quản lý, ưu tiên luồng: đặt lịch → tiếp đón → khám → hóa đơn → thu tiền → báo cáo.

## Quyết định

| Hạng mục | Lựa chọn | Lý do |
|---|---|---|
| Cấu trúc repo | Monorepo npm workspaces (`packages/shared`, `apps/api`, `apps/web`) | Một lệnh `npm run dev`; schema zod + kiểu API dùng chung, web và api không lệch nhau |
| Frontend | Next.js 16.4 (App Router), Tailwind 4, SWR | Lựa chọn của chủ dự án. Màn hình nội bộ sau đăng nhập → client component + SWR (tự tải lại khi quay lại tab, lịch tự làm mới 30 giây) |
| Backend | NestJS 12 | Lựa chọn của chủ dự án: module/controller/guard rõ ràng |
| Truy cập DB | Kysely + `kysely-codegen` sinh kiểu từ DB | **Database là nguồn sự thật** (trigger, hàm, cột generated, EXCLUDE); không dùng ORM định nghĩa lại schema. Kiểu TypeScript sinh từ chính DB nên không lệch |
| Kiểm tra đầu vào | zod 4 qua `StandardSchemaValidationPipe` của NestJS 12 | Cùng một schema cho form web và API; thông báo lỗi tiếng Việt (`z.locales.vi`) |
| Xác thực | JWT (HS256, `jose`) trong cookie httpOnly `nkaz_phien`; mật khẩu kiểm tra bằng `crypt()` của pgcrypto | Hash bcrypt đã có sẵn trong DB; cookie httpOnly không lộ cho JavaScript |
| Gọi API từ web | `rewrites` `/api/*` → NestJS | Cùng origin → cookie hoạt động, không cần CORS |
| Phân quyền | Guard toàn cục + `@ChoPhep(...)`; Quản lý được mọi việc (GĐ-03) | Kiểm tra ở API cho mọi request; `proxy.ts` ở web chỉ chuyển hướng lạc quan |
| Lỗi | `LoiFilter` chuyển lỗi PostgreSQL (RAISE, unique, check, exclusion) thành thông báo tiếng Việt | Luật nằm ở DB, thông báo thân thiện ở API |
| Kiểm thử | Vitest + supertest trên `NhaKhoaAZ_test` (sao chép bằng `CREATE DATABASE … TEMPLATE`) | Test chạy trên dữ liệu thật, không đụng DB đang dùng |
| Telemetry | Gỡ `@nestjs/observe` và `@nestjs/mau` khỏi khung NestJS | Không gửi dữ liệu phòng khám ra dịch vụ ngoài khi chưa có quyết định |

## Mẫu trang Next.js 16 (Cache Components + Partial Prefetching)
- `page.tsx` là server component mỏng, bọc client component trong `<Suspense>`.
- Layout `(ung-dung)` luôn render trang con; `useNguoiDung()` dùng `use(browser())` để server gửi fallback rồi đóng luồng,
  và chờ (suspend) trong trình duyệt tới khi `/api/auth/toi` tải xong. Nhờ vậy Next.js kiểm tra được instant navigation
  cho mọi trang mà không phải tắt bằng `instant = false`.

## Hệ quả
- Đổi schema → migration SQL → `npm run db:codegen` → TypeScript báo ngay chỗ cần sửa ở API.
- Thêm ràng buộc DB mới → bổ sung thông báo trong `THONG_BAO_RANG_BUOC`.
- Chưa có: giới hạn đăng nhập sai, triển khai lên Internet (cần PostgreSQL cloud), quy trình hoàn tiền.
