# ADR-002 — Giai đoạn 2: nhắc lịch, kho, quản trị

- **Ngày:** 28/11/2026
- **Trạng thái:** Đã chấp nhận
- **Phạm vi:** UC05–06, UC10, UC16, UC24–UC28, UC30

## Quyết định

| Hạng mục | Lựa chọn | Lý do |
|---|---|---|
| SMS (UC06) | Interface `NhaCungCapSms` (`apps/api/src/nhac-lich/sms.ts`). Mặc định **không có nhà cung cấp**: lễ tân chép nội dung, tự nhắn, bấm "Đã nhắn" | Chủ dự án chọn "nhắn tay + chừa chỗ". Không gửi dữ liệu bệnh nhân ra ngoài khi chưa có hợp đồng. Thêm nhà cung cấp = viết một lớp + đặt `SMS_NHA_CUNG_CAP` |
| Ảnh scan (UC10) | Lưu file ở thư mục `THU_MUC_TAI_LEN` (mặc định `apps/api/uploads`), multer giữ trong bộ nhớ rồi ghi file sau khi kiểm tra chữ ký file | Chạy local. Đổi sang lưu trữ đám mây chỉ cần sửa `luuAnhScan`/`layAnhScan` |
| Phân quyền | Guard đọc lại `tai_khoan`/`nhan_vien` ở **mỗi request** (khóa, nghỉ việc, vai trò) | Khóa tài khoản hoặc đổi vai trò có hiệu lực ngay, không chờ JWT hết hạn (12 giờ). Đổi lại mỗi request tốn thêm một truy vấn theo khóa chính, chấp nhận được |
| Luật mới | Đặt ở database (`06_giai_doan_2.sql`): `fn_ghi_nhac_lich`, `fn_dat_gia`, `fn_xoa_gia_hen`, `fn_kiem_ke`, trigger giữ lịch cho ca trực/nhân viên/ghế, hủy hỏng không vượt tồn, đối soát lệch phải ghi chú | Theo ADR-001: database là nguồn sự thật |
| Giao diện | Lễ tân: `/nhac-lich`, thẻ "Đối soát cuối ngày" trong Thu ngân, `/benh-nhan/so-hoa`. Quản lý: `/kho` (badge số cảnh báo trên menu, banner ở Báo cáo — GĐ-13), `/quan-tri` (ca trực, bảng giá & định mức vật tư, nhân viên – tài khoản, ghế). Bác sĩ: mục vật tư trên phiếu | Gom chức năng quản lý vào ít mục menu để thanh điều hướng không quá dài |
| Thông báo nổi | Khung thông báo là `popover`, mở lại mỗi khi có thông báo mới | Hộp thoại `<dialog>` modal nằm ở top layer, che thông báo lỗi; popover mở sau sẽ nằm trên hộp thoại |

## Hệ quả
- `npm run test:e2e` gồm cả `test/giai-doan-2.e2e-spec.ts` (25 test), ghi ảnh thử vào `apps/api/uploads-test/` (đã ignore).
- Vẫn chưa có: nhà cung cấp SMS thật, giới hạn đăng nhập sai, hoàn tiền (QĐ-11), triển khai Internet.
