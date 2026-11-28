---
name: chay-du-an
description: Khởi động và kiểm tra môi trường chạy local của web Nha khoa AZ (PostgreSQL Docker, API NestJS :4000, web Next.js :3000), tài khoản demo, xử lý cổng bận và lỗi kết nối. Dùng khi người dùng muốn chạy/mở/khởi động dự án, xem app, hoặc app không lên.
---

# Chạy dự án local

## 1. Kiểm tra nhanh
```bash
docker ps --filter name=nhakhoa-postgres --format '{{.Status}}'   # phải "Up"
curl -s localhost:4000/api/suc-khoe                               # {"trang_thai":"ok","db":"NhaKhoaAZ",…}
curl -s -o /dev/null -w "%{http_code}\n" localhost:3000/dang-nhap # 200
```
Nếu cả ba đều được thì app đang chạy, không khởi động thêm lần nữa.

## 2. Khởi động
1. Database: `docker compose up -d` ở thư mục gốc.
2. `apps/api/.env` phải tồn tại. **Không đọc hay in nội dung file này.** Nếu thiếu, hướng dẫn người dùng `cp apps/api/.env.example apps/api/.env` rồi tự điền mật khẩu DB và `JWT_SECRET` (≥ 32 ký tự).
3. Chạy `npm install` nếu chưa có `node_modules`.
4. Chạy `npm run dev` ở thư mục gốc, **trong nền** (run_in_background). Lệnh này build shared, rồi chạy shared (watch) + API :4000 + web :3000.
5. Đợi log có `API chạy tại http://localhost:4000/api` và web `Ready`, sau đó kiểm tra lại mục 1.

## 3. Tài khoản demo
Chỉ có khi đã nạp `database/90_du_lieu_mau.sql`. Mật khẩu chung `NhaKhoaAZ@2026`.

| Vai trò | Tên đăng nhập |
|---|---|
| Lễ tân | `letan.em`, `letan.giang` |
| Bác sĩ | `bs.an`, `bs.binh`, `bs.cuong`, `bs.dung` |
| Quản lý | `quanly.hung` |

Dữ liệu mẫu giả lập "hôm nay" = 28/11/2026.

## 4. Sự cố
| Triệu chứng | Xử lý |
|---|---|
| `EADDRINUSE` cổng 3000/4000 | PowerShell: `(Get-NetTCPConnection -LocalPort 4000 -State Listen).OwningProcess`. Chỉ dừng tiến trình **do chính phiên này mở** (node của dự án); nếu không chắc thì hỏi người dùng trước |
| API báo thiếu `DATABASE_URL` / `JWT_SECRET` | Thiếu hoặc sai `apps/api/.env` → nhờ người dùng điền |
| `db: NhaKhoaAZ_test` ở `/suc-khoe` cổng 4000 | Có API test đang chiếm cổng → dừng nó, chạy lại dev |
| Web gọi nhầm API | `API_URL` của rewrites chốt lúc build; dev đọc lúc khởi động |
| Mất kết nối DB sau `npm run test:e2e` | Bình thường: script tạo DB test ngắt kết nối; API tự kết nối lại |
| SQLTools trống ("nothing here") | Kết nối phải trỏ DB `NhaKhoaAZ` |

## 5. Báo người dùng
Ghi rõ URL (http://localhost:3000), tài khoản demo, và việc dev server đang chạy nền (nếu đóng phiên thì chạy lại `npm run dev`).
