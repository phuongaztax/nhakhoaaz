# Hướng dẫn phát triển

Đọc trước: [kien-truc.md](kien-truc.md), [../CLAUDE.md](../CLAUDE.md). Next.js 16 và NestJS 12 mới hơn kiến thức phổ biến, nên đọc
`apps/web/AGENTS.md` (tài liệu trong `node_modules/next/dist/docs/`) và `apps/api/AGENTS.md` trước khi viết code.

## 1. Cài đặt lần đầu

Yêu cầu: Node.js ≥ 22, Docker. Trên Windows dùng Git Bash.

```bash
docker compose up -d                       # PostgreSQL
# Tạo DB: chạy database/01 → 06 (+ 90 nếu muốn dữ liệu demo) — xem docs/database.md
cp apps/api/.env.example apps/api/.env     # điền mật khẩu DB, JWT_SECRET ≥ 32 ký tự
npm install
npm run dev                                # shared (watch) + API :4000 + web :3000
```

### Biến môi trường (`apps/api/.env`)

| Biến | Ý nghĩa |
|---|---|
| `DATABASE_URL` | DB API dùng: Neon (cloud) hoặc Docker local |
| `DATABASE_URL_LOCAL` | PostgreSQL Docker trên máy; test e2e sao chép từ đây khi `DATABASE_URL` trỏ lên cloud |
| `DB_POOL_MAX` | Số kết nối tối đa (mặc định 10) |
| `DATABASE_URL_TEST` | DB test, **phải** có tên kết thúc bằng `_test` |
| `JWT_SECRET`, `JWT_HET_HAN` | Ký phiên (mặc định 12h) |
| `PORT`, `WEB_ORIGIN` | Cổng API, origin web cho CORS |
| `THU_MUC_TAI_LEN` | Thư mục ảnh scan (mặc định `uploads`) |
| `SMS_NHA_CUNG_CAP` | Để trống = nhắn tay |

Web đọc `API_URL` (mặc định `http://localhost:4000`). Giá trị này **chốt lúc build** (rewrites).

## 2. Lệnh (chạy ở thư mục gốc)

| Lệnh | Việc |
|---|---|
| `npm run dev` | Chạy dev |
| `npm run typecheck` / `npm run lint` | Kiểm tra kiểu, oxlint (api) + eslint (web) |
| `npm run test:e2e` | Sao chép `NhaKhoaAZ` → `NhaKhoaAZ_test` rồi chạy `apps/api/test/*.e2e-spec.ts` |
| `npm run build` | Build shared → api → web |
| `npm run db:codegen` | Sinh lại `apps/api/src/database/db.types.ts` từ DB |

## 3. Quy ước

- **Tên:** tên miền nghiệp vụ viết tiếng Việt **không dấu**.

  | Loại | Kiểu viết | Ví dụ |
  |---|---|---|
  | File, route | kebab-case | `lich-hen` |
  | Hàm, biến | camelCase | `taoPhieu` |
  | Component | PascalCase | `HopThoaiDatLich` |
  | Trường JSON | snake_case như cột DB | `benh_nhan_id` |

- **Giao diện:** văn bản và thông báo lỗi bằng tiếng Việt có dấu.
- **Luật nghiệp vụ** đặt ở DB (trigger/hàm). API chỉ kiểm tra phân quyền, đầu vào, rồi gọi DB. Ràng buộc mới có tên → thêm vào `THONG_BAO_RANG_BUOC`.
- **API:**
  - Mỗi module một file: `@Injectable` service + `@Controller` + `@Module`, đăng ký trong `app.module.ts`.
  - Quyền: `@ChoPhep('le_tan' | 'bac_si' | 'quan_ly')`.
  - Đầu vào: `@Body({ schema })` / `@Query({ schema })` / `@Param('id', { schema: id })`.
  - Import tương đối phải có đuôi `.js` (ESM).
- **Schema & kiểu:** đặt trong `packages/shared/src/schema.ts` (zod) và `kieu.ts` (kiểu trả về). Hằng số + nhãn để ở `hang-so.ts`.
- **Web:**
  - `page.tsx` là server component mỏng: `metadata` + `<Suspense fallback={<DangTai />}>` bọc component client.
  - Component client: đọc người dùng bằng `useNguoiDung()`, kiểm tra quyền bằng `coQuyen()`.
  - Dữ liệu: `useApi` để đọc, `goiApi` để ghi.
  - Thông báo: `useThongBao()`.
  - Form: `schema.safeParse` trước khi gửi, lỗi từ server hiện bằng `loiTheoTruong`.
  - Dùng component có sẵn trong `ui.tsx`: `Nut`, `Truong`, `HopThoai`, `TieuDeTrang`, `Nhan`, `DangTai`, `KhungLoi`, `Rong`.
  - Lớp CSS dùng chung: `.the`, `.o-nhap`, `.bang`.
  - Tab lưu trên URL (`?the=`). Màn hình 390px không được tràn ngang: bảng bọc trong `overflow-x-auto`; con của grid cần `min-w-0`.
- **Sửa phiếu điều trị** luôn qua `moSua()` trong cùng transaction (QĐ-10).
- **Bí mật:** không commit `.env`, `uploads/`, mật khẩu. Ví dụ dùng `.env.example`.

## 4. Kiểm thử

| Lớp | Ở đâu | Khi nào |
|---|---|---|
| Luật DB | `database/99_kiem_thu.sql` | Mỗi lần đổi schema |
| Dữ liệu | `database/98_kiem_tra_du_lieu.sql` | Sau migration / nạp dữ liệu |
| API e2e | `apps/api/test/*.e2e-spec.ts` (Vitest + supertest) | Mỗi lần đổi API. Dữ liệu test tự tạo, tiền tố riêng mỗi file (`KT`, `KT2`) |
| Giao diện | Playwright điều khiển Edge, chạy với server test (xem skill `/kiem-tra-toan-bo`) | Mỗi lần đổi màn hình |

## 5. Thêm một chức năng

Đi theo thứ tự: DB → shared → API → test → web → tài liệu. Skill `/them-chuc-nang` có checklist chi tiết.

## 6. Sự cố thường gặp

| Triệu chứng | Nguyên nhân / cách sửa |
|---|---|
| `npm run dev` báo cổng 3000/4000 đang dùng | Còn tiến trình cũ: `Get-NetTCPConnection -LocalPort 4000` rồi dừng PID đó |
| SQLTools hiện "nothing here" | Kết nối đang trỏ DB `nhakhoa` thay vì `NhaKhoaAZ` (`.vscode/settings.json`) |
| API lỗi kết nối ngay sau `test:e2e` | Script tạo DB test ngắt kết nối tới `NhaKhoaAZ`; API tự kết nối lại |
| Web cổng khác vẫn gọi API :4000 | Rewrites chốt lúc build: `API_URL=http://localhost:4001 npx next build` |
| Thông báo lỗi bị hộp thoại che | Đã xử lý bằng popover trong `thong-bao.tsx`; đừng đổi khung thông báo về `div` thường |
| `docker cp` / `docker exec` sai đường dẫn trong Git Bash | Đặt `MSYS_NO_PATHCONV=1` |
| Dữ liệu demo "hôm nay" lệch ngày thật | Dữ liệu mẫu giả lập 28/11/2026; dựng lại DB nếu cần |

## 7. Skill cho Claude Code (`.claude/skills/`)

| Skill | Dùng khi |
|---|---|
| `/them-chuc-nang` | Thêm hoặc sửa một chức năng xuyên DB → API → web |
| `/doi-schema-db` | Thêm migration, đổi bảng / trigger / hàm |
| `/kiem-tra-toan-bo` | Trước khi báo xong: kiểu, lint, e2e, 98/99, build, thử trình duyệt |
| `/chay-du-an` | Khởi động môi trường, tài khoản demo, xử lý cổng bận |
