---
name: kiem-tra-toan-bo
description: Kiểm tra toàn bộ dự án Nha khoa AZ trước khi báo xong việc — typecheck, lint, test e2e API, kiểm thử luật DB (98/99), build, và thử giao diện thật bằng Playwright trên server test (không đụng dữ liệu đang dùng). Dùng sau khi sửa code/DB, trước khi nói "xong", hoặc khi người dùng yêu cầu kiểm tra kỹ.
---

# Kiểm tra toàn bộ

Chạy theo thứ tự, dừng ở bước hỏng đầu tiên để sửa. Báo kết quả trung thực: bước nào hỏng hoặc bỏ qua thì nói rõ, kèm output.

## 1. Kiểu & lint (thư mục gốc)
```bash
npm run typecheck
npm run lint
```
Không được có lỗi hay cảnh báo mới.

## 2. Database (khi có đổi SQL)
```bash
docker exec -i nhakhoa-postgres sh -c 'psql -U "$POSTGRES_USER" -d NhaKhoaAZ -q' < database/99_kiem_thu.sql 2>&1 | grep -E "SAI|ERROR|TẤT CẢ"
docker exec -i nhakhoa-postgres sh -c 'psql -U "$POSTGRES_USER" -d NhaKhoaAZ -At' < database/98_kiem_tra_du_lieu.sql | awk -F'|' '{print $NF}' | sort | uniq -c
```
- 99 phải in `=== TẤT CẢ KIỂM THỬ ĐẠT ===`.
- 98 chỉ có `OK`.
- Có migration mới thì làm thêm bước "dựng lại từ đầu" trong skill `/doi-schema-db`.

## 3. Test e2e API
```bash
npm run test:e2e
```
- Lệnh tạo lại `NhaKhoaAZ_test` từ `NhaKhoaAZ`, nên **ngắt kết nối đang mở tới NhaKhoaAZ**. API dev tự kết nối lại; báo người dùng nếu họ đang thao tác.
- Mọi test phải đạt. Ghi số test đạt / tổng.

## 4. Build
```bash
npm run build
```
Trang mới phải có trong bảng Route.

## 5. Thử giao diện thật (khi đổi màn hình)
Chạy trên **server test** để không ghi vào dữ liệu đang dùng: web :3100 → API :4001 → `NhaKhoaAZ_test`.

1. **API test** (chạy nền), sau bước 4:
   ```bash
   cd apps/api && DATABASE_URL="$(grep '^DATABASE_URL_TEST=' .env | cut -d= -f2-)" PORT=4001 WEB_ORIGIN=http://localhost:3100 THU_MUC_TAI_LEN=uploads-test node dist/main.js
   ```
   Lệnh này chỉ trích một dòng URL vào biến, **không in** nội dung `.env`.
2. **Web test:** rewrites `/api/*` chốt lúc **build**, nên phải build lại với API test rồi mới start (chạy nền):
   ```bash
   cd apps/web && API_URL=http://localhost:4001 npx next build && API_URL=http://localhost:4001 npx next start -p 3100
   ```
3. **Kiểm tra trỏ đúng DB:** `curl -s localhost:3100/api/suc-khoe` phải trả `"db":"NhaKhoaAZ_test"`. Nếu ra `NhaKhoaAZ` thì **dừng lại**, vì web đang ghi vào dữ liệu thật.
4. **Playwright:** cài `playwright-core` vào thư mục scratchpad (không cài vào repo), dùng Edge có sẵn:
   ```bash
   cd <scratchpad>/pw && npm init -y >/dev/null && npm i playwright-core
   cp <repo>/.claude/skills/kiem-tra-toan-bo/scripts/thu-giao-dien.mjs . && node thu-giao-dien.mjs http://localhost:3100 ../anh-thu
   ```
   - Script đăng nhập 3 vai trò demo và mở mọi trang ở 1366px và 390px.
   - Nó bắt lỗi console, lỗi trang, API ≥ 500, khung lỗi, tràn ngang; ảnh lưu trong thư mục ảnh.
   - Thêm trang mới: truyền đường dẫn ở cuối lệnh, hoặc sửa mảng `VAI_TRO`.
5. **Kịch bản riêng:** chức năng mới có thao tác (bấm nút, điền form) thì viết thêm kịch bản Playwright riêng theo mẫu trong script. Chờ thông báo bằng `getByRole('status')`; lỗi hiện ở `getByRole('alert')`.
6. **Xem ảnh:** mở vài ảnh chụp bằng công cụ Read. Validator không thấy được chữ đè nhau, cột sai định dạng, nhãn khó hiểu.
7. **Dọn dẹp:**
   - Dừng tiến trình đang nghe cổng 3100 và 4001 (chỉ những tiến trình do phiên này mở).
   - **Build lại web bình thường** (`npm run build`), để `.next` không còn trỏ API :4001.

## 6. Báo cáo
Liệt kê ngắn gọn:
- typecheck / lint: sạch hay không;
- 99, 98;
- e2e: x/y đạt;
- build: OK;
- giao diện: lỗi gì đã sửa, lỗi gì còn;
- những bước đã bỏ qua và lý do.
