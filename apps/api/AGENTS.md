# AGENTS.md — apps/api (NestJS)

## NestJS

This app's version of NestJS (12) is likely newer than what you know. https://docs.nestjs.com/llms.txt indexes its documentation, with a markdown page per chapter.

Nest's packages are ESM only, and this project is ESM too: relative imports end in `.js`, `__dirname` doesn't exist (use `import.meta.dirname`), and tests run on Vitest, so mocks are `vi.fn()`, not `jest.fn()`.

Validation works with Zod (Standard Schema), with no classes or decorator metadata: `StandardSchemaValidationPipe` (registered globally in `src/cau-hinh-app.ts`) with `@Body({ schema })`, `@Query({ schema })` or `@Param('id', { schema })`.

## Dự án này

- `src/main.ts` đọc `.env`, gọi `cauHinhApp()` (prefix `/api`, cookie-parser, pipe zod, `LoiFilter`, CORS) và lắng nghe `PORT` (mặc định 4000).
- `src/database/database.module.ts` cung cấp Kysely qua token `KYSELY` (`@Inject(KYSELY) db: Db`). Bộ chuyển kiểu `pg`:
  int8/numeric → number, date → `'YYYY-MM-DD'`, timestamptz → chuỗi ISO — khớp `.kysely-codegenrc.json`.
- `src/database/db.types.ts` **sinh tự động** bằng `npm run db:codegen`; không sửa tay.
- Luật nghiệp vụ nằm trong database (trigger/hàm). Gọi hàm DB bằng `sql\`select fn_...\``; đừng viết lại luật trong TypeScript.
- Phân quyền: guard toàn cục `XacThucGuard`; `@ChoPhep(...)`, `@CongKhai()`, `@NguoiDungHienTai()` trong `src/common/xac-thuc.ts`.
- Lỗi PostgreSQL → thông báo tiếng Việt trong `src/common/loi.filter.ts` (`THONG_BAO_RANG_BUOC`).
- Telemetry `@nestjs/observe` đã được gỡ có chủ ý (xem `docs/decisions/ADR-001-kien-truc-web.md`); không thêm lại khi chưa được yêu cầu.

## Kiểm thử

- `npm run test:e2e` tạo lại `NhaKhoaAZ_test` từ `NhaKhoaAZ` rồi chạy `test/*.e2e-spec.ts` (Vitest + supertest).
- Test tự tạo dữ liệu riêng (tiền tố "KT") nên không phụ thuộc dữ liệu mẫu và chạy được vào bất kỳ giờ nào.
- Khi đổi hành vi API, thêm/sửa test trong `test/luong-kham.e2e-spec.ts`.
