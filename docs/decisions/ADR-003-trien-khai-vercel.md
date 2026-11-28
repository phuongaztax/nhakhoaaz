# ADR-003 — Triển khai lên Vercel + Neon

- **Ngày:** 28/11/2026
- **Trạng thái:** Đã chấp nhận
- **Địa chỉ:** https://nhakhoaaz.vercel.app (web), https://nhakhoaaz-api.vercel.app (API, chỉ web gọi)

## Quyết định

| Hạng mục | Lựa chọn | Lý do |
|---|---|---|
| Cấu trúc | **Hai project Vercel** cùng repo GitHub `phuongaztax/nhakhoaaz`: `nhakhoaaz` (Root Directory `apps/web`, Next.js) và `nhakhoaaz-api` (Root Directory `apps/api`) | Dùng tính năng ổn định. Chế độ Vercel Services còn beta và chưa ghi rõ cách cài npm workspaces |
| Gọi API | Web chuyển tiếp `/api/*` sang `API_URL=https://nhakhoaaz-api.vercel.app` (rewrites, chốt lúc build) | Trình duyệt chỉ thấy một domain, nên cookie httpOnly `nkaz_phien` (Secure) vẫn hoạt động, không cần CORS |
| Chạy NestJS | Hàm tự viết `apps/api/api/index.mjs`: nạp `dist/` (đã `nest build`), khởi tạo app **một lần mỗi instance**; `apps/api/vercel.json` chuyển mọi đường dẫn về hàm | Cách nhận diện NestJS tự động của Vercel làm request treo với dự án ESM có `await` ở cấp module |
| Vùng | `sin1` (Singapore) cho cả web và API | Cùng vùng với Neon `ap-southeast-1`; mỗi truy vấn khỏi phải vòng qua Mỹ |
| Database | Neon, chuỗi kết nối **pooler** (`-pooler`) cho API trên Vercel, `DB_POOL_MAX=5` | Hàm serverless mở nhiều kết nối; PgBouncer của Neon gom lại. Múi giờ đặt bằng `ALTER DATABASE` |
| Ảnh scan (UC10) | Vercel Blob **private** (`nhakhoaaz-scan`, sin1). API kiểm tra đăng nhập rồi stream ảnh, không có URL công khai | Vercel không có ổ đĩa lưu lâu dài. Chạy ở máy vẫn ghi `apps/api/uploads/` (`kho-anh.ts` tự chọn) |
| Build | Cả hai project build `@nhakhoa/shared` trước (`npm run build -w @nhakhoa/shared --prefix ../..`) | Gói dùng chung xuất từ `dist/` |
| Triển khai | Push lên `main` thì cả hai project tự deploy production | Không cần lệnh tay; mỗi PR có bản preview |

## Biến môi trường

| Project | Biến | Ghi chú |
|---|---|---|
| `nhakhoaaz-api` | `DATABASE_URL` (Secret, chuỗi pooler) | Production + Preview |
| | `JWT_SECRET` (Secret, ngẫu nhiên 48 byte) | Khác với máy local; đổi thì mọi phiên bị đăng xuất |
| | `DB_POOL_MAX=5`, `WEB_ORIGIN` | |
| | `BLOB_READ_WRITE_TOKEN` | Do Vercel tạo khi nối kho Blob |
| `nhakhoaaz` | `API_URL=https://nhakhoaaz-api.vercel.app` | |

**Lưu ý:** bản preview vẫn dùng chung database Neon production. Muốn tách riêng thì tạo branch Neon cho preview.

## Hệ quả
- Đổi code API thì kiểm tra `npm run build -w api` vẫn tạo được `dist/app.module.js` và `dist/cau-hinh-app.js`.
- Gói Hobby không xem được log runtime bằng CLI (`vercel logs` chỉ dành cho team). Muốn xem lỗi thì vào dashboard Vercel → Logs.
- `vercel dev` không chạy được trên Windows (lỗi quyền symlink). Thử hàm ở máy bằng cách tạo server HTTP gọi `api/index.mjs`.
