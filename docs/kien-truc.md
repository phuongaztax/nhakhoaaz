# Kiến trúc

Lý do chọn từng thành phần: [ADR-001](decisions/ADR-001-kien-truc-web.md), [ADR-002](decisions/ADR-002-giai-doan-2.md).

## 1. Tổng thể

```mermaid
flowchart LR
  B[Trình duyệt] -- "/ , /lich-hen, …" --> W[Next.js 16<br/>apps/web :3000]
  B -- "/api/*" --> W
  W -- "rewrite /api/* (chốt lúc build)" --> A[NestJS 12<br/>apps/api :4000]
  A -- "Kysely + pg" --> D[(PostgreSQL 17<br/>NhaKhoaAZ)]
  A -- "ảnh scan" --> F[[apps/api/uploads/]]
  S[packages/shared<br/>zod schema, kiểu, nhãn] -.-> W
  S -.-> A
```

- **Một origin:** trình duyệt chỉ gọi `/api/*` trên cổng web, Next.js chuyển tiếp sang NestJS. Cookie phiên `nkaz_phien` là httpOnly và không cần CORS.
- **Dùng chung:** `packages/shared` chứa schema zod (kiểm tra form ở web **và** body ở API), kiểu dữ liệu trả về, nhãn tiếng Việt, hàm định dạng tiền/ngày.
- **Database là nguồn sự thật:** luật nghiệp vụ nằm trong ràng buộc, trigger, hàm SQL. API gọi các hàm này, không viết lại luật.

## 2. Luồng một request (ví dụ: đặt giá mới)

1. **Web** `quan-tri/bang-gia.tsx`: `datGiaSchema.safeParse()` báo lỗi ngay dưới ô nhập, rồi `goiApi('/bang-gia', 'POST', body)`.
2. **Guard** `XacThucGuard`: đọc JWT trong cookie, rồi đọc lại tài khoản trong DB (bị khóa? nghỉ việc? vai trò hiện tại?), rồi kiểm tra `@ChoPhep('quan_ly')`.
3. **Pipe** zod (`@Body({ schema: datGiaSchema })`): sai thì trả 400 `{ message, loi: [{path, message}] }`.
4. **Service** `BangGiaService.datGia`: chạy `select fn_dat_gia(...)`.
5. **Database:** `fn_dat_gia` kiểm tra ngày ≥ hôm nay, đóng khoảng giá cũ, mở khoảng mới; ràng buộc EXCLUDE chặn chồng khoảng.
6. **Lỗi:** `LoiFilter` chuyển lỗi PostgreSQL thành HTTP kèm thông báo tiếng Việt:
   - `RAISE` → 422
   - trùng (unique / exclusion) → 409
   - vi phạm `CHECK` → 400
7. **Web:** `tb.loi(e)` hiện thông báo nổi (popover, nằm trên cả hộp thoại).

## 3. Thư mục chính

| Đường dẫn | Vai trò |
|---|---|
| `apps/api/src/<module>/<module>.module.ts` | Mỗi module gồm controller, service và `@Module` trong **một file**, trừ `kham` và `lich-hen` (service tách riêng) |
| `apps/api/src/*/truy-van.ts` | Câu truy vấn gốc dùng chung, ví dụ `truyVanLichHen` |
| `apps/api/src/common/` | `xac-thuc.ts` (guard, decorator), `loi.filter.ts` (`THONG_BAO_RANG_BUOC`), `thoi-gian.ts` (giờ VN) |
| `apps/api/src/database/db.types.ts` | Kiểu bảng **sinh tự động** (`npm run db:codegen`) |
| `apps/api/src/nhac-lich/sms.ts` | Cổng gửi SMS: chưa có nhà cung cấp nên lễ tân nhắn tay |
| `apps/web/src/app/(ung-dung)/<trang>/` | `page.tsx` (server, mỏng) bọc component client trong `<Suspense>` |
| `apps/web/src/components/` | `ui.tsx` (Nut, Truong, HopThoai…), `khung-ung-dung.tsx` (menu, `useNguoiDung`), `thong-bao.tsx` |
| `apps/web/src/lib/api.ts` | `goiApi` (JSON hoặc FormData), `useApi` (SWR), `loiTheoTruong` |
| `database/` | SQL đánh số chạy theo thứ tự, 98 (kiểm tra dữ liệu), 99 (kiểm thử luật) |

## 4. Phân quyền

| Vai trò | Được làm |
|---|---|
| Lễ tân `le_tan` | Lịch hẹn, nhắc lịch & SMS, bệnh nhân (kể cả số hóa, ảnh scan), hóa đơn, thu tiền, đối soát |
| Bác sĩ `bac_si` | Hàng chờ, phiếu điều trị (dịch vụ, thuốc, vật tư, liệu trình), hẹn tái khám, cập nhật tiền sử/dị ứng |
| Quản lý `quan_ly` | **Mọi việc** (GĐ-03) + báo cáo, kho, ca trực, bảng giá, nhân viên, ghế |

- Phân quyền kiểm tra ở API; `proxy.ts` ở web chỉ chuyển người chưa đăng nhập tới `/dang-nhap`.
- Menu ẩn mục không có quyền bằng `coQuyen()`.

## 5. Thời gian

- Phòng khám chỉ dùng một múi giờ `Asia/Ho_Chi_Minh`:
  - Pool `pg` đặt `TimeZone` cho mỗi kết nối.
  - Web và API tính "hôm nay" bằng `homNay()` / `homNayVN()`.
- Kiểu dữ liệu trả về:

  | Kiểu | Dạng |
  |---|---|
  | Ngày | `'YYYY-MM-DD'` |
  | Giờ | `'HH:MM:SS'` |
  | Thời điểm | chuỗi ISO |
  | Tiền | `number` (VNĐ, không lẻ) |
