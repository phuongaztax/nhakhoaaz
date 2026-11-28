# CLAUDE.md — Dự án Web Nha khoa

> File này cung cấp ngữ cảnh cho Claude Code khi làm việc trong repo.
> **Trạng thái:** Giai đoạn 1 (luồng khám cốt lõi) và giai đoạn 2 (nhắc lịch, kho, quản trị) đã chạy local:
> Next.js + NestJS + PostgreSQL `NhaKhoaAZ`. Đủ 30 use case.
> Còn thiếu: `dac-ta-phong-kham.md` (mẫu sổ hẹn, phiếu điều trị, bảng giá) — GĐ-18.

## 1. Tổng quan dự án
- **Tên dự án:** Website Nha khoa (Buoi4_nhakhoa)
- **Mục tiêu:** Thay sổ hẹn giấy, Excel bảng giá, phiếu điều trị viết tay của phòng khám 1 cơ sở, 3 ghế, 4 bác sĩ.
- **Đối tượng người dùng:** Lễ tân, Bác sĩ, Quản lý (bệnh nhân chưa dùng trực tiếp — GĐ-01).
- **Đặc tả:** `docs/specs/dac-ta-tong-quan.md`
- **Use case + giả định:** `docs/use-case.md` (sơ đồ `docs/diagrams/use-case.svg`)
- **Quyết định dữ liệu:** `database/quyet-dinh.md` — đọc trước khi đổi schema
- **Quyết định kiến trúc:** `docs/decisions/ADR-001-kien-truc-web.md`, `ADR-002-giai-doan-2.md`
- **Tài liệu dự án:** `docs/README.md` (mục lục): kiến trúc, API, database, hướng dẫn phát triển, hướng dẫn sử dụng

### Skill dự án (`.claude/skills/`) — dùng thay vì tự nghĩ lại quy trình
- `/them-chuc-nang` — thêm/sửa chức năng: DB → shared → API → test → web → tài liệu
- `/doi-schema-db` — migration mới, kiểm thử 98/99, codegen, dựng lại từ đầu
- `/kiem-tra-toan-bo` — typecheck, lint, e2e, build, thử giao diện Playwright trên server test (script kèm theo)
- `/chay-du-an` — khởi động môi trường local, tài khoản demo, xử lý sự cố

### Phạm vi giai đoạn 1 (đã làm)
Đăng nhập + phân quyền; lịch hẹn UC01–UC04, tiếp đón UC09; bệnh nhân UC07–UC08, UC11; phiếu điều trị UC12–UC15, UC17–UC18;
hóa đơn, giảm giá, thu tiền, công nợ UC19–UC23; báo cáo R1–R8 (UC29).
### Giai đoạn 2 (đã làm)
Nhắc lịch + SMS UC05–06 (`/nhac-lich`), số hóa hồ sơ giấy + ảnh scan UC10 (`/benh-nhan/so-hoa`), vật tư trên phiếu UC16,
đối soát UC24 (thẻ trong Thu ngân), ca trực UC25 / bảng giá + định mức UC26 / nhân viên – tài khoản – ghế UC30 (`/quan-tri`),
kho + cảnh báo UC27–28 (`/kho`). SMS chưa có nhà cung cấp → lễ tân nhắn tay (GĐ-17, ADR-002).

## 2. Tech stack
- **Monorepo** npm workspaces: `packages/shared`, `apps/api`, `apps/web`
- **Frontend** `apps/web`: Next.js 16.4 (App Router, Cache Components + Partial Prefetching bật), React 19.3, Tailwind 4, SWR
- **Backend** `apps/api`: NestJS 12 (ESM, Vitest, oxlint), Kysely 0.29 + `pg`, JWT (jose) trong cookie httpOnly
- **Dùng chung** `packages/shared`: schema zod 4 (kiểm tra đầu vào ở cả web và api), kiểu dữ liệu API, nhãn tiếng Việt, định dạng tiền/ngày
- **Database:** PostgreSQL 17 (Docker, container `nhakhoa-postgres`), database `"NhaKhoaAZ"` — luôn để tên trong ngoặc kép.
  Bản cloud: **Neon** (PostgreSQL 18, `neondb`, Singapore) — API dev trỏ tới qua `DATABASE_URL`; test e2e vẫn sao chép từ Docker
  (`DATABASE_URL_LOCAL`). Kiểm thử `99_…` chỉ chạy local. Chi tiết: `docs/database.md` mục 7
- **Hosting:** Vercel — web `nhakhoaaz` (https://nhakhoaaz.vercel.app) + API `nhakhoaaz-api`, region sin1; push `main` tự deploy.
  API trên Vercel chạy qua `apps/api/api/index.mjs` (nạp `dist/`), ảnh scan ở Vercel Blob private. Chi tiết: ADR-003

## 3. Cấu trúc thư mục
```
.
├── CLAUDE.md / README.md
├── package.json               # workspaces + script gốc (dev, build, test…)
├── docker-compose.yml         # PostgreSQL
├── packages/shared/src/       # hang-so.ts, schema.ts (zod), kieu.ts (kiểu API), dinh-dang.ts
├── apps/api/                  # NestJS — đọc apps/api/AGENTS.md
│   ├── .env(.example)         # DATABASE_URL, DATABASE_URL_TEST, JWT_SECRET…
│   ├── src/database/          # db.types.ts (SINH TỰ ĐỘNG, không sửa tay), database.module.ts
│   ├── src/common/            # xac-thuc.ts (guard, @ChoPhep, @CongKhai), loi.filter.ts, thoi-gian.ts
│   ├── src/<module>/          # auth, danh-muc, benh-nhan, lich-hen, kham, hoa-don, bao-cao,
│   │                          # nhac-lich (sms.ts), doi-soat, ca-truc, bang-gia, kho, nhan-vien
│   ├── uploads/               # ảnh scan hồ sơ giấy (UC10) — KHÔNG commit
│   ├── scripts/tao-db-test.mjs
│   └── test/*.e2e-spec.ts     # e2e trên NhaKhoaAZ_test
├── apps/web/                  # Next.js — đọc apps/web/AGENTS.md
│   └── src/
│       ├── proxy.ts           # chưa có cookie phiên → /dang-nhap
│       ├── app/dang-nhap/
│       ├── app/(ung-dung)/    # khu vực sau đăng nhập: lich-hen, nhac-lich, benh-nhan (+ so-hoa), kham,
│       │                      # thu-ngan (+ doi-soat), hoa-don, bao-cao, kho, quan-tri
│       ├── components/        # ui.tsx, khung-ung-dung.tsx, dat-lich.tsx, chi-tiet-lich.tsx, benh-nhan.tsx, chon-rang.tsx…
│       └── lib/               # api.ts (goiApi, useApi), danh-muc.ts
├── database/                  # SQL theo số thứ tự + quyet-dinh.md
└── docs/                      # specs, use-case, diagrams, decisions
```

## 4. Lệnh thường dùng (chạy ở thư mục gốc)
- Cài đặt: `npm install` · lần đầu: `cp apps/api/.env.example apps/api/.env` rồi điền mật khẩu DB + `JWT_SECRET`
- Chạy dev: `npm run dev` → web http://localhost:3000, API http://localhost:4000/api (web gọi `/api/*` qua rewrite)
- Build: `npm run build` · Kiểm tra kiểu: `npm run typecheck` · Lint: `npm run lint`
- Test e2e API: `npm run test:e2e` (tự tạo lại `NhaKhoaAZ_test` từ `NhaKhoaAZ` — ngắt kết nối đang mở tới NhaKhoaAZ)
- Sinh lại kiểu DB sau khi đổi schema: `npm run db:codegen` (ghi `apps/api/src/database/db.types.ts`)
- Database (chạy theo thứ tự trong `database/`):
  - `01_tao_database.sql` (kết nối DB `postgres`) → `02_schema.sql` → `03_views_bao_cao.sql` → `04_du_lieu_mac_dinh.sql` → migration `05_…`, `06_…` (theo số)
  - Dữ liệu demo (tùy chọn, chỉ chạy trên DB mới, sau mọi migration): `90_du_lieu_mau.sql` — "hôm nay" giả lập là 28/11/2026, mật khẩu demo `NhaKhoaAZ@2026`
  - Dựng lại từ đầu: `DROP DATABASE "NhaKhoaAZ" WITH (FORCE)` rồi chạy lại 01 → migration cuối → 90
  - Ví dụ: `docker exec -i nhakhoa-postgres sh -c 'psql -U "$POSTGRES_USER" -d NhaKhoaAZ -v ON_ERROR_STOP=1' < database/02_schema.sql`
  - Kiểm tra dữ liệu (chỉ đọc, mọi dòng phải `OK`): `database/98_kiem_tra_du_lieu.sql`
  - Kiểm thử luật nghiệp vụ (chạy trên bảng trống trong transaction, tự ROLLBACK): `database/99_kiem_thu.sql`
  - Đổi schema → thêm file migration mới số tiếp theo (dưới 90), không sửa file đã chạy; thêm phép thử vào `99_kiem_thu.sql`, chạy lại 98 và 99, rồi `npm run db:codegen`.

## 5. Quy ước code
- Ngôn ngữ giao diện và thông báo lỗi: Tiếng Việt (có dấu, UTF-8).
- Tên miền nghiệp vụ (biến, hàm, file, route, cột DB) viết **tiếng Việt không dấu**, khớp tên cột trong database:
  file/route `kebab-case` (`lich-hen`), biến/hàm `camelCase` (`taoPhieu`), component `PascalCase` (`HopThoaiDatLich`),
  trường dữ liệu API giữ `snake_case` như cột DB (`benh_nhan_id`).
- **Database là nguồn sự thật**: luật nghiệp vụ nằm ở ràng buộc/trigger/hàm SQL. API gọi lại (vd `fn_lap_hoa_don`,
  `fn_giam_gia_tong`), không viết lại luật song song. Lỗi DB được `LoiFilter` chuyển thành thông báo tiếng Việt —
  ràng buộc mới cần thêm vào `THONG_BAO_RANG_BUOC` trong `apps/api/src/common/loi.filter.ts`.
- Đầu vào API kiểm tra bằng schema zod trong `packages/shared/src/schema.ts` (`@Body({ schema })`); web dùng lại schema đó cho form.
- Phân quyền: `@ChoPhep('le_tan', …)` trên controller/route; Quản lý luôn được phép (GĐ-03); route công khai dùng `@CongKhai()`.
- Sửa phiếu điều trị đã hoàn tất phải qua `moSua()` (ghi người sửa + lý do trong cùng transaction — QĐ-10).
- Web: mỗi `page.tsx` là server component mỏng bọc client component trong `<Suspense>`; client đọc params bằng
  `useParams`/`useSearchParams`; lấy người dùng bằng `useNguoiDung()`; gọi API bằng `goiApi`/`useApi` (`src/lib/api.ts`).
- Giao diện responsive, ưu tiên mobile-first.
- Không commit file bí mật (`.env`, khóa API...). Dùng `.env.example` để mô tả biến môi trường.

## 6. Quy trình làm việc với Claude
1. Đọc spec trong `docs/specs/` và use case trong `docs/use-case.md` trước khi code một chức năng.
2. Chưa có spec → hỏi lại, không tự suy đoán yêu cầu nghiệp vụ.
3. Quyết định kiến trúc quan trọng → ghi vào `docs/decisions/`.
4. Thay đổi lớn → nêu kế hoạch trước, làm sau.
5. Next.js 16 / NestJS 12 mới hơn kiến thức huấn luyện → đọc tài liệu đi kèm package trước khi viết
   (`node_modules/next/dist/docs/`, `apps/api/AGENTS.md`).
6. Xong việc: chạy skill `/kiem-tra-toan-bo` (typecheck, lint, e2e, build; đổi giao diện thì thử bằng Playwright trên server test).
7. Đổi API / màn hình / DB thì cập nhật `docs/api.md`, `docs/huong-dan-su-dung.md`, `docs/database.md` tương ứng.

## 7. Ghi chú / Ràng buộc
- `NhaKhoaAZ_test` chỉ là bản sao để test — có thể bị xóa/tạo lại bất cứ lúc nào.
- Mật khẩu demo `NhaKhoaAZ@2026` chỉ dùng cho dữ liệu mẫu; đổi trước khi dùng thật.
- Chưa có giới hạn số lần đăng nhập sai (nên thêm `@nestjs/throttler` trước khi đưa lên mạng).
- Khóa tài khoản / đổi vai trò có hiệu lực ngay: `XacThucGuard` đọc lại tài khoản ở mỗi request.
- Gửi SMS thật: viết lớp `NhaCungCapSms` trong `apps/api/src/nhac-lich/sms.ts` + đặt `SMS_NHA_CUNG_CAP` — cần chủ dự án chọn nhà cung cấp.
- Rewrites `/api/*` của Next.js được chốt lúc **build**: muốn web trỏ API khác cổng thì build lại với `API_URL=...`.
- Chưa có quy trình hoàn tiền / điều chỉnh hóa đơn đã thu (QĐ-11) — cần đặc tả.
