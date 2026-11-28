---
name: them-chuc-nang
description: Thêm hoặc sửa một chức năng nghiệp vụ của web Nha khoa AZ xuyên suốt database → packages/shared → API NestJS → test e2e → trang Next.js → tài liệu. Dùng khi người dùng yêu cầu chức năng mới, use case mới, màn hình mới, endpoint mới, hoặc đổi luật nghiệp vụ.
---

# Thêm / sửa chức năng (Nha khoa AZ)

Mục tiêu: chức năng chạy đúng ở cả 4 tầng, luật nghiệp vụ nằm ở database, có test, có tài liệu.

## 0. Trước khi code
1. Đọc use case liên quan trong `docs/use-case.md`, giả định GĐ-xx và quyết định QĐ-xx trong `database/quyet-dinh.md`.
2. Đặc tả không nói rõ và lựa chọn ảnh hưởng nghiệp vụ → **hỏi người dùng** (CLAUDE.md mục 6). Không tự đoán luật.
3. Thay đổi lớn: nêu kế hoạch ngắn (bảng/hàm DB, endpoint, màn hình) trước khi làm.
4. Tìm code mẫu gần nhất để chép theo:
   - Module API một file: `apps/api/src/kho/kho.module.ts`
   - Trang có tab: `apps/web/src/app/(ung-dung)/kho/kho.tsx`
   - Form trong hộp thoại: `HopThoaiMatHang` trong cùng file

## 1. Database (nếu có luật / bảng mới)
Dùng skill `/doi-schema-db`. Tóm tắt các bước:
1. Viết migration mới.
2. Thêm phép thử vào 99.
3. Chạy 98 và 99.
4. Chạy `npm run db:codegen`.
5. Thêm thông báo cho ràng buộc mới vào `THONG_BAO_RANG_BUOC`.

Luật ("không được…", "tự động…") viết bằng trigger/hàm SQL. API gọi `sql\`select fn_...\``.

## 2. packages/shared
- `src/hang-so.ts`: enum mới (khớp ENUM DB) + `NHAN_…` tiếng Việt.
- `src/schema.ts`: schema zod cho body/query, xuất kèm `type XInput = z.infer<…>`. Dùng các helper có sẵn:
  - `id`, `ngay`, `tien`
  - `chuoi(max)`, `chuoiTuyChon(max)`, `soDienThoai`, `khungGio`
- `src/kieu.ts`: interface kiểu trả về (snake_case như cột DB; ngày `'YYYY-MM-DD'`, thời điểm ISO, tiền `number`).
- Đổi shared thì chạy `npm run build -w @nhakhoa/shared` (dev đã có watch).

## 3. API (`apps/api/src/<module>/<module>.module.ts`)
- **Service:** `@Injectable()` với `constructor(@Inject(KYSELY) private readonly db: Db)`.
  - Nhiều bước ghi → `this.db.transaction().execute(async (trx) => …)`.
  - Kiểu trả về: `.$castTo<KieuShared>()`.
- **Controller:**
  - Quyền: `@ChoPhep('le_tan' | 'bac_si' | 'quan_ly')` (Quản lý luôn qua). Chỉ dùng `@CongKhai()` khi thật sự công khai.
  - Đầu vào: `@Body({ schema })`, `@Query({ schema })`, `@Param('id', { schema: id })`.
  - Người dùng: `@NguoiDungHienTai() nd`.
  - Mã trả về: `@HttpCode(200)` cho POST hành động, `204` cho DELETE không trả gì.
- **Module:** `@Module({ controllers, providers })`, rồi thêm vào `imports` trong `src/app.module.ts`.
- **Lỗi:** `NotFoundException` / `ConflictException` / `UnprocessableEntityException`, thông báo tiếng Việt. Lỗi DB đã được `LoiFilter` chuyển sẵn.
- **Import:** đường dẫn tương đối có đuôi `.js`. Không sửa tay `db.types.ts`.
- **Sửa phiếu điều trị:** luôn gọi `moSua()` trong cùng transaction (QĐ-10).

## 4. Test e2e (`apps/api/test/*.e2e-spec.ts`)
- Thêm `describe` vào file phù hợp hoặc tạo file mới, chép phần `beforeAll` của `giai-doan-2.e2e-spec.ts`.
- Dữ liệu tự tạo với **tiền tố riêng** cho tên đăng nhập, mã dịch vụ, mã mặt hàng, vì các file dùng chung DB test.
- Ngày test lấy từ `congNgay(homNay(), n)`, giờ lấy từ `gio_mo_cua`, để chạy được vào bất kỳ ngày/giờ nào.
- Phải có test cho:
  - đường đi đúng;
  - phân quyền: 403 cho vai trò không được phép;
  - luật bị chặn: 400 / 409 / 422 kèm thông báo.

## 5. Web (`apps/web/src/app/(ung-dung)/<trang>/`)
- **`page.tsx`:** chép từ `kho/page.tsx`, gồm `metadata` + `<Suspense fallback={<DangTai />}>`.
- **Component client:** dòng đầu `"use client"`.
  - Dữ liệu: `useApi<T>(duongDan)` để đọc, `goiApi<T>(duongDan, phuongThuc, body)` để ghi (FormData được).
  - Quyền: `useNguoiDung()` + `coQuyen(nd, …)`.
  - Thông báo: `useThongBao()` → `tb.thanhCong` / `tb.loi`.
- **Form:**
  - `schema.safeParse()` trước khi gửi.
  - Lỗi theo trường: `setLoi(loiTheoTruong(err))`.
  - Ô nhập dùng `<Truong nhan batBuoc loi>{(id) => <input id={id} className="o-nhap" />}</Truong>`.
- **Giao diện:**
  - Hộp thoại dùng `HopThoai`; tiêu đề trang dùng `TieuDeTrang`.
  - Tab lưu ở `?the=` bằng `router.replace`.
  - Bảng: `<div className="the overflow-x-auto"><table className="bang">`.
  - Grid có bảng bên trong: thêm `min-w-0` cho con của grid.
- **Menu:** thêm vào `MENU` trong `components/khung-ung-dung.tsx` (kèm `vaiTro`).
- **Ngôn ngữ:** văn bản tiếng Việt có dấu; ưu tiên mobile (390px không tràn ngang).

## 6. Tài liệu
- Endpoint mới → `docs/api.md`.
- Thao tác người dùng → `docs/huong-dan-su-dung.md`.
- Quyết định dữ liệu → `database/quyet-dinh.md`. Quyết định kiến trúc → `docs/decisions/ADR-xxx.md`.
- Phạm vi, cấu trúc thư mục, lệnh → `CLAUDE.md`, `README.md`.

## 7. Kết thúc
Chạy skill `/kiem-tra-toan-bo`. Chỉ báo xong khi mọi bước đạt; bước nào bỏ qua thì nói rõ.
