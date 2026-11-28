---
name: doi-schema-db
description: Đổi schema database NhaKhoaAZ (PostgreSQL trong Docker) đúng quy trình — viết migration mới, thêm kiểm thử 99, chạy kiểm tra 98, sinh lại kiểu Kysely, thử dựng lại từ đầu. Dùng khi cần thêm/sửa bảng, cột, ràng buộc, trigger, hàm hoặc view SQL.
---

# Đổi schema database `NhaKhoaAZ`

Database là nguồn sự thật: luật nghiệp vụ nằm ở đây (CLAUDE.md mục 5). Tên DB có chữ hoa nên **luôn dùng ngoặc kép** `"NhaKhoaAZ"`.
Trên Git Bash, các lệnh `docker` có đường dẫn `/tmp/...` cần `export MSYS_NO_PATHCONV=1`.
Không in mật khẩu DB (có trong `apps/api/.env` và `.vscode/settings.json`) ra màn hình.

## 1. Viết migration
- File mới trong `database/`, số **tiếp theo sau migration cuối và dưới 90**: `ls database` để xem. Ví dụ `07_<mo-ta>.sql`.
- **Không sửa** file migration đã chạy (01–06…). Cần đổi hàm cũ thì `CREATE OR REPLACE` trong file mới.
- Mẫu:
  ```sql
  -- 07_<mo-ta>.sql — Migration: <mục đích>. Chạy sau 06_…. Chạy lại nhiều lần vẫn an toàn.
  BEGIN;
  CREATE OR REPLACE FUNCTION …;
  DROP TRIGGER IF EXISTS tg_x ON bang;
  CREATE TRIGGER tg_x …;
  ALTER TABLE … ADD COLUMN IF NOT EXISTS …;
  COMMIT;
  ```
- Thông báo `RAISE EXCEPTION` viết bằng **tiếng Việt cho người dùng cuối**. API trả nguyên văn với mã 422.
- Đặt tên ràng buộc rõ ràng (`ck_…`, `ux_…`, `ex_…`) để map thông báo.
- Ghi số tiền trong thông báo: `replace(to_char(x, 'FMS999,999,999'), ',', '.')`. Số lượng: `trim_scale(x)`.
- Kiểm tra dữ liệu mẫu `database/90_du_lieu_mau.sql` vẫn chạy được với trigger mới. Dữ liệu mẫu chạy **sau** mọi migration, nên trigger mới không được tạo bản ghi trùng với những gì file đó tự insert. Nếu có nguy cơ, dùng hàm SQL gọi từ API thay vì trigger (như `fn_ghi_nhac_lich`).

## 2. Chạy trên DB đang dùng
```bash
docker exec -i nhakhoa-postgres sh -c 'psql -U "$POSTGRES_USER" -d NhaKhoaAZ -v ON_ERROR_STOP=1 -q' < database/07_<mo-ta>.sql
```
Lưu ý: `docker exec` phải có `-i` khi đưa SQL qua stdin.

## 3. Kiểm thử luật — `database/99_kiem_thu.sql`
- Thêm khối mới **trước** dòng `\echo '=== TẤT CẢ KIỂM THỬ ĐẠT ==='`.
- Viết theo kiểu sẵn có:
  - Kỳ vọng bị chặn: `SELECT pg_temp.phai_loi($$<câu lệnh>$$, '<mã> <mô tả>');`
  - Kỳ vọng đúng: `DO $$ BEGIN … ASSERT …; RAISE NOTICE 'OK  …'; END $$;`
- File chạy trên bảng trống (TRUNCATE trong transaction) và tự ROLLBACK, không để lại dữ liệu.
```bash
docker exec -i nhakhoa-postgres sh -c 'psql -U "$POSTGRES_USER" -d NhaKhoaAZ -q' < database/99_kiem_thu.sql 2>&1 | grep -E "OK|SAI|ERROR|TẤT CẢ"
```
Phải kết thúc bằng `=== TẤT CẢ KIỂM THỬ ĐẠT ===` và không có `SAI`/`ERROR`.

## 4. Kiểm tra dữ liệu — `database/98_kiem_tra_du_lieu.sql`
```bash
docker exec -i nhakhoa-postgres sh -c 'psql -U "$POSTGRES_USER" -d NhaKhoaAZ -At' < database/98_kiem_tra_du_lieu.sql | awk -F'|' '{print $NF}' | sort | uniq -c
```
Mọi dòng phải là `OK`. Có bất biến dữ liệu mới thì thêm phép kiểm tra chỉ đọc vào 98.

## 5. Đồng bộ code
1. `npm run db:codegen` ghi lại `apps/api/src/database/db.types.ts` (không sửa tay).
2. `npm run typecheck`, rồi sửa mọi chỗ báo lỗi.
3. Ràng buộc có tên → thêm thông báo vào `THONG_BAO_RANG_BUOC` trong `apps/api/src/common/loi.filter.ts`.
4. Enum mới → thêm vào `packages/shared/src/hang-so.ts` kèm nhãn tiếng Việt.

## 6. Thử dựng lại từ đầu (bắt buộc với trigger/ràng buộc mới)
Dựng DB nháp `NhaKhoaAZ_nhap` theo thứ tự 02 → … → migration mới → 90 → 98 → 99, rồi xóa DB nháp:
- Chép các file SQL vào container: `docker cp database/<f>.sql nhakhoa-postgres:/tmp/sql/`.
- Tạo DB: `CREATE DATABASE "NhaKhoaAZ_nhap" TEMPLATE template0 ENCODING UTF8`, sau đó `ALTER DATABASE … SET timezone TO 'Asia/Ho_Chi_Minh'`.
- Chạy từng file với `psql -v ON_ERROR_STOP=1 -f`.
- Cuối cùng `DROP DATABASE "NhaKhoaAZ_nhap"`.

**Không DROP `NhaKhoaAZ`** khi người dùng chưa đồng ý.

## 7. Tài liệu
- Quyết định mới → `database/quyet-dinh.md` (QĐ-xx: quyết định + lý do).
- Bảng file SQL, hàm, trigger → `docs/database.md`.
- Thứ tự chạy migration → `CLAUDE.md` mục 4 nếu cần.
- Đổi thứ tự chạy dữ liệu mẫu → sửa dòng ghi chú đầu `90_du_lieu_mau.sql`.
