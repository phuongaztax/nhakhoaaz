# Nha khoa AZ — Hệ thống quản lý phòng khám nha khoa

Lịch hẹn, tiếp đón, phiếu điều trị theo răng, hóa đơn – thu tiền – công nợ và báo cáo tháng cho phòng khám 3 ghế, 4 bác sĩ.

- **Web:** Next.js 16 (`apps/web`) · **API:** NestJS 12 (`apps/api`) · **Database:** PostgreSQL 17 `NhaKhoaAZ` (`database/`)

**Bản online:** https://nhakhoaaz.vercel.app (Vercel + Neon, Singapore — xem `docs/decisions/ADR-003-trien-khai-vercel.md`).
Push lên `main` là tự deploy.

## Chạy trên máy

Yêu cầu: Node.js ≥ 22, Docker.

```bash
# 1. Database (lần đầu: chạy các file SQL trong database/ theo thứ tự — xem CLAUDE.md mục 4)
docker compose up -d

# 2. Cấu hình API
cp apps/api/.env.example apps/api/.env   # điền mật khẩu DB và JWT_SECRET

# 3. Cài và chạy
npm install
npm run dev
```

Mở http://localhost:3000 và đăng nhập bằng tài khoản demo (mật khẩu `NhaKhoaAZ@2026`, chỉ có khi đã nạp `database/90_du_lieu_mau.sql`):

| Vai trò | Tên đăng nhập | Màn hình chính |
|---|---|---|
| Lễ tân | `letan.em`, `letan.giang` | Lịch hẹn, Nhắc lịch, Bệnh nhân (số hóa hồ sơ giấy), Thu ngân (đối soát) |
| Bác sĩ | `bs.an`, `bs.binh`, `bs.cuong`, `bs.dung` | Khám bệnh, phiếu điều trị (dịch vụ, thuốc, vật tư) |
| Quản lý | `quanly.hung` | Báo cáo, Kho, Quản trị (ca trực, bảng giá, nhân viên, ghế) + mọi chức năng |

## Lệnh

| Lệnh | Việc |
|---|---|
| `npm run dev` | Chạy shared (watch) + API :4000 + web :3000 |
| `npm run build` | Build cả ba |
| `npm run typecheck` / `npm run lint` | Kiểm tra kiểu / lint |
| `npm run test:e2e` | Test API trên bản sao `NhaKhoaAZ_test` |
| `npm run db:codegen` | Sinh lại kiểu TypeScript từ database |

Tài liệu: đặc tả `docs/specs/`, use case `docs/use-case.md`, quyết định dữ liệu `database/quyet-dinh.md`,
kiến trúc `docs/decisions/` (ADR-001, ADR-002).

Database có sẵn: chạy thêm migration mới nhất, ví dụ `database/06_giai_doan_2.sql`, rồi `npm run db:codegen`.
