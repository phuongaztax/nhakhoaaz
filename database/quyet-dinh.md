# Quyết định thiết kế dữ liệu

> Ghi lại cách xử lý ba chỗ phòng khám đang "làm mỗi lần một kiểu" (xem [docs/specs/dac-ta-tong-quan.md](../docs/specs/dac-ta-tong-quan.md)).
> Tên bảng/cột dưới đây là **dự kiến**, dùng để minh họa; sẽ chốt khi thiết kế schema.

---

## QĐ-01 — Hai bác sĩ cùng làm cho một khách

**Hiện trạng:** có buổi hai bác sĩ cùng làm, hồ sơ ghi cả hai tên.

**Mâu thuẫn:** luật nói "một lịch hẹn gắn đúng một bác sĩ", nhưng thực tế có hai người làm. Ngoài ra quản lý cần **chia tiền theo bác sĩ** (R1).

**Lựa chọn:**
- **Lịch hẹn vẫn gắn đúng 1 bác sĩ**, gọi là *bác sĩ phụ trách* (`lich_hen.bac_si_id`). Bác sĩ này dùng để kiểm tra trùng lịch và ca trực.
- **Mỗi dòng dịch vụ trên phiếu điều trị ghi bác sĩ thực hiện** (`chi_tiet_dieu_tri.bac_si_thuc_hien_id`). Mặc định là bác sĩ phụ trách; khi thêm bác sĩ cùng làm thì chọn lại theo từng dòng.
- Phiếu điều trị có danh sách bác sĩ tham gia (`phieu_dieu_tri_bac_si`, vai trò: *chính* / *cùng làm*) để in và xem lại, đúng như "hồ sơ ghi hai tên".
- **Doanh thu bác sĩ (R1) tính theo dòng dịch vụ**: dòng nào thuộc bác sĩ nào thì tiền về bác sĩ đó.

**Lý do:**
- Giữ nguyên luật một lịch hẹn – một bác sĩ – một ghế, nên kiểm tra trùng lịch vẫn đơn giản và chắc chắn.
- Chia tiền theo dòng sát với thực tế ("ai làm việc gì") và không cần đặt ra tỷ lệ chia 50/50 tùy tiện.
- Bác sĩ cùng làm chỉ hỗ trợ ngắn trong buổi, không chiếm khung của chính họ. Nếu cần giữ chỗ cho cả hai bác sĩ thì đặt thêm một lịch hẹn cho bác sĩ thứ hai.

**Đánh đổi:** nếu hai bác sĩ cùng làm **một** việc và muốn chia tiền việc đó, cách này chưa hỗ trợ. Khi phát sinh, có thể thêm bảng phân chia tỷ lệ theo dòng mà không phải đổi cấu trúc hiện có.

---

## QĐ-02 — Trẻ dưới 15 tuổi dùng chung số điện thoại của mẹ

**Hiện trạng:** lễ tân ghi số của mẹ cho trẻ, nên hai chị em có chung một số.

**Mâu thuẫn:** luật nói "nhận biết bệnh nhân bằng số điện thoại", nhưng số điện thoại lại không phân biệt được từng người.

**Lựa chọn:**
- Mỗi bệnh nhân có **mã riêng** (`benh_nhan.id`, hiển thị dạng `BN000123`). **Số điện thoại không phải khóa định danh và không UNIQUE.**
- Số điện thoại vẫn là **cách tra cứu chính**: nhập SĐT, hệ thống trả về **danh sách** người dùng số đó; lễ tân chọn theo tên và năm sinh.
- Có thêm thông tin **người giám hộ** (`benh_nhan.nguoi_giam_ho_ten`, `quan_he_giam_ho`) cho bệnh nhân dưới 15 tuổi. Số điện thoại ghi là số liên hệ (của mẹ).
- Khi trẻ có số riêng thì cập nhật SĐT của trẻ. Lịch sử khám không bị ảnh hưởng vì gắn theo mã bệnh nhân.
- Ngày sinh **bắt buộc** với bệnh nhân dưới 15 tuổi, để phân biệt các anh chị em dùng chung số.

**Lý do:**
- Giữ thói quen của lễ tân (hỏi số điện thoại) mà không ép một số chỉ thuộc về một người.
- Nhiều người lớn trong một nhà dùng chung số cũng được xử lý theo cùng cách.
- Tránh ghép nhầm hồ sơ khám, đơn thuốc và công nợ của hai đứa trẻ. Đây là rủi ro chuyên môn và pháp lý (hồ sơ phải giữ 5 năm).

**Đánh đổi:** tra SĐT có thể ra nhiều kết quả, lễ tân phải chọn thêm một bước. Bù lại, danh sách luôn hiện tên kèm năm sinh nên chọn nhanh.

---

## QĐ-03 — Giảm giá lúc ghi ở tổng, lúc ghi ở từng dòng

**Hiện trạng:** có hóa đơn giảm ở tổng, có hóa đơn giảm ở từng dòng dịch vụ.

**Vấn đề:** nếu lưu hai kiểu song song thì doanh thu theo bác sĩ (R1) sẽ sai, vì giảm ở tổng không biết thuộc dòng nào. Ngoài ra lúc nào cũng có hai công thức để tính "còn nợ".

**Lựa chọn:**
- **Chỉ lưu giảm giá ở cấp dòng** (`chi_tiet_hoa_don.giam_gia`). `thanh_tien = don_gia × so_luong − giam_gia`.
- Giao diện vẫn cho **nhập giảm giá ở tổng** (theo số tiền hoặc %). Khi lưu, hệ thống **phân bổ xuống từng dòng theo tỷ lệ giá trị dòng**, làm tròn đến 1.000đ; phần lệch do làm tròn cộng vào dòng có giá trị lớn nhất.
- Hóa đơn lưu **lý do giảm** và **người duyệt** (`hoa_don.ly_do_giam`, `hoa_don.nguoi_duyet_giam_id`).
- Tổng hóa đơn = tổng `thanh_tien` các dòng; còn nợ = tổng hóa đơn − tổng các lần thu.

**Lý do:**
- Chỉ một nguồn dữ liệu, nên tổng, công nợ và doanh thu theo bác sĩ luôn khớp nhau.
- Giảm ở tổng được chia công bằng cho các bác sĩ theo phần việc của họ.
- Lễ tân vẫn thao tác như cũ, phần phân bổ do hệ thống tự làm.

**Đánh đổi:** không còn biết hóa đơn từng được "giảm ở tổng" hay "giảm ở dòng". Nếu cần dấu vết này, có thể thêm cờ `hoa_don.kieu_giam` ('tong' | 'dong') để hiển thị mà không ảnh hưởng cách tính.

---

## Quyết định liên quan khác (rút ra từ luật phòng khám)

| Mã | Quyết định | Lý do |
|---|---|---|
| QĐ-04 | Dòng hóa đơn **chép đơn giá lúc làm** (snapshot), không tham chiếu giá hiện hành. Bảng giá lưu theo khoảng hiệu lực (`hieu_luc_tu`, `hieu_luc_den`). | Luật "hóa đơn đã lập giữ nguyên giá"; vẫn tra được giá ở bất kỳ thời điểm nào. |
| QĐ-05 | Chặn trùng lịch ngay ở database bằng ràng buộc UNIQUE trên (`bac_si_id`, `ngay`, `khung_gio`) và (`ghe_id`, `ngay`, `khung_gio`), chỉ áp cho lịch chưa hủy (partial/filtered index). | Hai lễ tân thao tác cùng lúc vẫn không thể tạo lịch trùng. |
| QĐ-06 | "Còn nợ" là **giá trị tính ra** từ hóa đơn và các lần thu, không lưu cột riêng (hoặc chỉ lưu làm cache, cập nhật bằng trigger). | Luôn đúng, không lệch số. |
| QĐ-07 | Phiếu điều trị sửa thì lưu **bảng lịch sử phiên bản** (người sửa, thời điểm, nội dung cũ). | Luật lưu vết khi sửa phiếu. |
| QĐ-08 | Không xóa cứng bệnh nhân, phiếu và hóa đơn; dùng cờ `da_xoa` / `luu_tru`. | Luật giữ hồ sơ 5 năm. |
| QĐ-09 | Thuốc và vật tư dùng chung bảng `mat_hang`. Mọi biến động ghi vào **sổ kho** `giao_dich_kho` (nhập +, xuất −, chỉ được ghi thêm); tồn kho = SUM. Kê thuốc / dùng vật tư tự ghi sổ bằng trigger; sửa/xóa thì ghi bút toán hoàn. Mỗi mặt hàng có `nguong_canh_bao`. | Truy được vì sao tồn kho giảm, không ai sửa được số tồn, và có dữ liệu cho cảnh báo. |
| QĐ-11 | Tiền đã thu là bất biến. Dòng hóa đơn giữ nguyên giá và số lượng; khi hóa đơn đã có khoản thu thì **không** thêm, xóa dòng hay đổi giảm giá, và **không hủy** được. Khoản thu không sửa được; ghi nhầm thì xóa và ghi lại, chỉ khi ngày đó **chưa đối soát**. **Chưa thiết kế:** quy trình hoàn tiền / điều chỉnh hóa đơn đã thu (cần đặc tả). | Không để xảy ra nợ âm hay tiền "treo"; két đã đối soát thì không ai sửa được số liệu ngày đó. |
| QĐ-10 | Phiếu điều trị có trạng thái **nháp → hoàn tất** (`hoan_tat_luc`). Nháp sửa tự do; đã hoàn tất thì phải `UPDATE phieu_dieu_tri SET updated_by, ly_do_sua` trước, trong cùng transaction, rồi mới sửa dòng con. Trigger chụp toàn bộ phiếu cũ vào `lich_su_phieu_dieu_tri`. | Bác sĩ ghi dần trong lúc khám mà không sinh hàng chục phiên bản; chỉ lưu vết khi sửa lại phiếu đã chốt. |

## Giai đoạn 2 (migration `06_giai_doan_2.sql`)

| Mã | Quyết định | Lý do |
|---|---|---|
| QĐ-12 | Nhắc lịch qua `fn_ghi_nhac_lich`: mỗi cuộc gọi là một dòng `nhac_lich`. *Đã xác nhận* → lịch chuyển "Đã xác nhận". *Không nghe máy* → tạo **một** tin SMS `cho_gui` cho lịch đó (gọi lại vẫn không nghe máy thì không nhắn lặp). Nội dung SMS **không dấu**. Chưa có nhà cung cấp (GĐ-17) → lễ tân nhắn tay rồi đánh dấu `nhan_tay`. | Khách không bị nhắn nhiều lần; tin không dấu rẻ hơn, không lỗi font; vẫn lưu đủ trạng thái gửi. |
| QĐ-13 | Đặt giá bằng `fn_dat_gia(dịch vụ, giá, từ ngày)`: chỉ cho ngày **≥ hôm nay**. Hàm tự đóng khoảng giá đang mở tại ngày đó. Cùng ngày bắt đầu thì sửa giá hẹn. Giá hẹn chưa tới ngày thì xóa được (`fn_xoa_gia_hen`, mở lại giá cũ); giá đã áp dụng thì không xóa, không sửa. | Lịch sử giá luôn đúng với giá đã báo khách; hóa đơn cũ vốn đã chép giá (QĐ-04). |
| QĐ-14 | Ca trực không xóa, thu hẹp hay chuyển được nếu làm rơi lịch hẹn đang chờ (trigger `tg_ca_truc_giu_lich`). Không cho nghỉ bác sĩ hay ngừng ghế còn lịch hẹn sắp tới. Ca của ngày đã qua không sửa (API). | Không có lịch hẹn nằm ngoài ca hay ở ghế đã ngừng. |
| QĐ-15 | Kho: **hủy hỏng** không được vượt tồn. Xuất do kê thuốc hay làm dịch vụ vẫn cho âm vì thực tế đã dùng; kiểm kê sẽ điều chỉnh lại. **Kiểm kê** nhập số đếm, `fn_kiem_ke` ghi bút toán `dieu_chinh` cho phần chênh. Cảnh báo dưới ngưỡng tự đóng khi nhập đủ. Quản lý cũng đánh dấu xử lý được, nhưng lần xuất sau mà vẫn dưới ngưỡng thì hệ thống báo lại. | Sổ kho chỉ ghi thêm (QĐ-09); số âm cho thấy có sai lệch cần kiểm kê. |
| QĐ-16 | Đối soát: két lệch thì bắt buộc ghi chú (trigger). Đếm lại cùng ngày thì cập nhật bản ghi cũ. Tiền mặt hệ thống luôn tính lại lúc xem; nếu có khoản thu sau lúc đối soát, giao diện nhắc đếm lại. | Mọi chênh lệch đều có giải thích. |
| QĐ-17 | Ảnh scan hồ sơ giấy (UC10) lưu thành file trong `apps/api/uploads/scan/` (không commit), database chỉ ghi tên file. API kiểm tra kiểu file theo nội dung (JPG/PNG/WEBP/PDF, tối đa 5 MB), chỉ trả file cho người đã đăng nhập. | Chạy local, không phụ thuộc dịch vụ lưu trữ ngoài; ảnh là dữ liệu cá nhân. |
