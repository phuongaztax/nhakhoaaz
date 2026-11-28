# API

## Quy ước chung

- **Địa chỉ gốc:** `http://localhost:4000/api`. Web gọi qua `/api/*` cùng origin.
- **Xác thực:** cookie `nkaz_phien`, nhận từ `POST /auth/dang-nhap`. Cũng nhận header `Authorization: Bearer`.
- **Cột "Quyền":** `LT` lễ tân · `BS` bác sĩ · `QL` quản lý · *mọi* = mọi người đã đăng nhập. Quản lý luôn được phép.
- **Đầu vào:** kiểm tra bằng schema zod trong [`packages/shared/src/schema.ts`](../packages/shared/src/schema.ts). Kiểu dữ liệu trả về nằm trong [`kieu.ts`](../packages/shared/src/kieu.ts).
- **Lỗi** trả dạng `{ message, loi?: [{ path, message }] }`:

  | Mã | Khi nào |
  |---|---|
  | 400 | Dữ liệu sai |
  | 401 | Chưa đăng nhập hoặc tài khoản bị khóa |
  | 403 | Không có quyền |
  | 404 | Không tìm thấy |
  | 409 | Trùng / xung đột |
  | 413 | File quá lớn |
  | 422 | Vi phạm luật nghiệp vụ (thông báo lấy từ `RAISE` trong DB) |
  | 503 | Chưa có nhà cung cấp SMS |

## Xác thực & danh mục

| Phương thức | Đường dẫn | Quyền | Ghi chú |
|---|---|---|---|
| GET | `/suc-khoe` | công khai | Kiểm tra API và DB |
| POST | `/auth/dang-nhap` | công khai | `{ ten_dang_nhap, mat_khau }` → đặt cookie |
| POST | `/auth/dang-xuat` | công khai | Xóa cookie |
| GET | `/auth/toi` | mọi | Người dùng hiện tại |
| GET | `/danh-muc` | mọi | Bác sĩ, ghế, dịch vụ (kèm giá hôm nay), lý do hủy, thuốc, vật tư (kèm tồn), giờ mở cửa |

## Bệnh nhân (UC07, UC08, UC10, UC11)

| Phương thức | Đường dẫn | Quyền | Ghi chú |
|---|---|---|---|
| GET | `/benh-nhan?q=` | mọi | Tìm theo SĐT (đầu số), mã BN, tên không dấu |
| GET | `/benh-nhan/:id` | mọi | Hồ sơ + lịch hẹn, lịch sử điều trị, hóa đơn, liệu trình |
| POST | `/benh-nhan` | LT | Thêm; có `ngay_kham_cuoi_ho_so_giay` thì coi là đã số hóa |
| PATCH | `/benh-nhan/:id` | LT, BS | Sửa từng phần |
| POST | `/benh-nhan/so-hoa` | LT | Số hóa hồ sơ giấy (bắt buộc ngày khám cuối) |
| GET | `/benh-nhan/so-hoa/thong-ke` | LT | Đã số hóa / 4.100, hôm nay, 15 hồ sơ gần nhất |
| POST | `/benh-nhan/:id/anh-scan` | LT | multipart, trường `file`: JPG/PNG/WEBP/PDF ≤ 5 MB |
| GET | `/benh-nhan/:id/anh-scan` | mọi | Trả file ảnh scan |

## Lịch hẹn (UC01–UC04, UC09)

| Phương thức | Đường dẫn | Quyền | Ghi chú |
|---|---|---|---|
| GET | `/lich-hen?ngay=` | mọi | Lịch theo ngày (ghế, bác sĩ trực, lịch) |
| GET | `/lich-hen/khung-trong?ngay=&bac_si_id=&benh_nhan_id=` | mọi | Khung trống |
| GET | `/lich-hen/:id` | mọi | |
| POST | `/lich-hen` | LT, BS | Đặt lịch (bác sĩ chỉ đặt cho mình — tái khám) |
| PATCH | `/lich-hen/:id` | LT | Đổi lịch |
| POST | `/lich-hen/:id/huy` | LT | `{ ben_huy, ly_do_huy_id, ghi_chu? }` |
| POST | `/lich-hen/:id/tiep-don` | LT | → Đã đến |
| POST | `/lich-hen/:id/khong-den` | LT | |

## Nhắc lịch & SMS (UC05, UC06)

| Phương thức | Đường dẫn | Quyền | Ghi chú |
|---|---|---|---|
| GET | `/nhac-lich?ngay=` | LT | Lịch cần nhắc + kết quả gọi gần nhất + trạng thái SMS |
| POST | `/nhac-lich` | LT | `{ lich_hen_id, ket_qua, ghi_chu? }` → `fn_ghi_nhac_lich` |
| GET | `/sms` | LT | Tin chờ nhắn / không gửi được của lịch sắp tới |
| GET | `/sms/nha-cung-cap` | LT | `{ nha_cung_cap: null }` nghĩa là nhắn tay |
| POST | `/sms/:id/da-nhan-tay` | LT | |
| POST | `/sms/:id/that-bai` | LT | `{ loi }` |
| POST | `/sms/:id/gui` | LT | 503 khi chưa có nhà cung cấp |

## Khám & phiếu điều trị (UC12–UC18)

| Phương thức | Đường dẫn | Quyền | Ghi chú |
|---|---|---|---|
| GET | `/kham/hang-cho?ngay=` | BS | Khách đã đến của bác sĩ |
| POST | `/phieu` | BS | `{ lich_hen_id }` |
| GET | `/phieu/:id` | mọi | |
| PATCH | `/phieu/:id` | BS | Chẩn đoán, ghi chú (+ `ly_do_sua` nếu đã hoàn tất) |
| POST / DELETE | `/phieu/:id/dong[/:dongId]` | BS | Dòng dịch vụ theo răng FDI |
| POST / DELETE | `/phieu/:id/thuoc[/:thuocId]` | BS | Đơn thuốc (trừ kho) |
| POST / DELETE | `/phieu/:id/vat-tu[/:vatTuId]` | BS | Vật tư dùng thêm / bỏ (trừ / hoàn kho) |
| POST | `/phieu/:id/hoan-tat` | BS | Chốt phiếu, từ đây sửa phải có lý do |
| POST | `/lieu-trinh` | BS | Tạo liệu trình + hóa đơn trọn gói |

Với `DELETE`, lý do sửa truyền qua query `?ly_do_sua=`.

## Hóa đơn & thu tiền (UC19–UC23)

| Phương thức | Đường dẫn | Quyền | Ghi chú |
|---|---|---|---|
| GET | `/hoa-don/cho-lap` | LT | Phiếu đã hoàn tất chưa có hóa đơn |
| GET | `/hoa-don?q=&con_no=1` | LT | Tra cứu / công nợ |
| GET | `/hoa-don/:id` | LT | |
| POST | `/hoa-don` | LT | `{ phieu_dieu_tri_id }` → `fn_lap_hoa_don` |
| POST | `/hoa-don/:id/giam-gia` | LT | `{ kieu: tien \| phan_tram, gia_tri, ly_do }` |
| POST | `/hoa-don/:id/thanh-toan` | LT | `{ so_tien, hinh_thuc, ma_giao_dich_nh? }` |
| POST | `/hoa-don/:id/huy` | LT | Chỉ khi chưa thu tiền |

## Đối soát (UC24)

| Phương thức | Đường dẫn | Quyền | Ghi chú |
|---|---|---|---|
| GET | `/doi-soat?ngay=` | LT | Tiền mặt hệ thống, chuyển khoản, danh sách khoản thu, bản đối soát đã ghi |
| POST | `/doi-soat` | LT | `{ ngay, tien_mat_dem, ghi_chu? }`. Lệch thì bắt buộc ghi chú; đếm lại thì cập nhật |
| GET | `/doi-soat/lich-su?thang=` | LT | |

## Ca trực (UC25)

| Phương thức | Đường dẫn | Quyền | Ghi chú |
|---|---|---|---|
| GET | `/ca-truc?tu=&den=` | mọi | Tối đa 6 tuần; kèm số lịch hẹn trong ca |
| POST | `/ca-truc` | QL | |
| PATCH | `/ca-truc/:id` | QL | Không làm rơi lịch hẹn |
| DELETE | `/ca-truc/:id` | QL | Chỉ ca không có lịch hẹn |
| POST | `/ca-truc/sao-chep` | QL | `{ tuan_nguon, tuan_dich }` → `{ da_them, bo_qua }` |

## Bảng giá & dịch vụ (UC20, UC26)

| Phương thức | Đường dẫn | Quyền | Ghi chú |
|---|---|---|---|
| GET | `/bang-gia` | mọi | Dịch vụ + giá hiện tại, giá hẹn, lịch sử giá, định mức vật tư |
| POST | `/bang-gia` | QL | `{ dich_vu_id, don_gia, hieu_luc_tu ≥ hôm nay }` → `fn_dat_gia` |
| DELETE | `/bang-gia/:id` | QL | Xóa giá hẹn chưa tới ngày |
| POST | `/dich-vu` | QL | Kèm `don_gia` ban đầu (tùy chọn) |
| PATCH | `/dich-vu/:id` | QL | |
| PUT | `/dich-vu/:id/dinh-muc` | QL | `{ dong: [{ mat_hang_id, so_luong }] }` (chỉ vật tư) |

## Kho (UC27, UC28)

| Phương thức | Đường dẫn | Quyền | Ghi chú |
|---|---|---|---|
| GET | `/kho` | QL | Tồn kho mọi mặt hàng |
| GET | `/kho/:id/so-kho` | QL | 200 bút toán gần nhất + tồn sau mỗi bút toán |
| POST | `/kho/nhap` | QL | `{ mat_hang_id, so_luong, don_gia?, nha_cung_cap? }` |
| POST | `/kho/huy-hong` | QL | `{ mat_hang_id, so_luong, ghi_chu }`, không vượt tồn |
| POST | `/kho/kiem-ke` | QL | `{ mat_hang_id, so_dem }` → kèm `chenh_lech` |
| GET | `/kho/canh-bao` | QL | Cảnh báo đang mở |
| POST | `/kho/canh-bao/:id/xu-ly` | QL | |
| POST / PATCH | `/mat-hang[/:id]` | QL | Thuốc bắt buộc có giá bán |

## Nhân viên, tài khoản, ghế (UC30)

| Phương thức | Đường dẫn | Quyền | Ghi chú |
|---|---|---|---|
| GET / POST | `/nhan-vien` | QL | |
| PATCH | `/nhan-vien/:id` | QL | Không tự đổi vai trò / cho mình nghỉ; không cho nghỉ bác sĩ còn lịch |
| POST | `/nhan-vien/:id/tai-khoan` | QL | `{ ten_dang_nhap, mat_khau }` (≥ 8 ký tự, có chữ và số) |
| PATCH | `/nhan-vien/:id/tai-khoan` | QL | `{ bi_khoa? , mat_khau? }`, có hiệu lực ngay |
| GET / POST | `/ghe` | QL | |
| PATCH | `/ghe/:id` | QL | Không ngừng ghế còn lịch hẹn |

## Báo cáo (UC29)

| Phương thức | Đường dẫn | Quyền | Ghi chú |
|---|---|---|---|
| GET | `/bao-cao?thang=YYYY-MM` | QL | R1–R8 |
