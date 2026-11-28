# Hướng dẫn sử dụng — Nha khoa AZ

Mở trình duyệt vào địa chỉ phòng khám (máy chạy thử: http://localhost:3000), đăng nhập bằng tài khoản Quản lý cấp.
Menu phía trên chỉ hiện chức năng của vai trò bạn. Trên điện thoại, kéo ngang thanh menu để thấy hết.

---

## Lễ tân

### Đặt lịch (UC01–UC02)
1. **Lịch hẹn**, chọn ngày, bấm **+ Đặt lịch**.
2. Tìm khách theo **số điện thoại**. Một số có thể của nhiều người (mẹ và các con), nên chọn đúng người theo **tên + năm sinh**. Khách mới thì bấm **Thêm bệnh nhân**.
   - Trẻ dưới 15 tuổi bắt buộc có ngày sinh và người giám hộ.
   - Khách cũ có hồ sơ giấy: tích **"Bệnh nhân cũ, có hồ sơ giấy"** và nhập ngày khám cuối trên giấy.
3. Chọn bác sĩ, sau đó chọn khung 30 phút còn trống. Hệ thống chỉ hiện khung bác sĩ có ca trực và còn ghế.

### Nhắc lịch (UC05–UC06), mỗi chiều
1. **Nhắc lịch**: mặc định hiện lịch của **ngày mai**. Bấm vào số điện thoại để gọi.
2. Ghi kết quả bằng các nút:
   - **Xác nhận**: lịch chuyển sang "Đã xác nhận".
   - **Không nghe máy**: hệ thống soạn sẵn tin nhắn ở thẻ **Tin cần nhắn**. Mỗi lịch chỉ nhắn một lần.
   - **Xin đổi** / **Xin hủy**: mở chi tiết lịch để đổi hoặc hủy ngay (hủy phải chọn lý do).
3. Thẻ **Tin cần nhắn**:
   1. Bấm **Chép nội dung**, nhắn bằng điện thoại phòng khám.
   2. Bấm **Đã nhắn**.
   3. Số không liên lạc được thì bấm **Không gửi được** và ghi lý do.

### Tiếp đón (UC09)
Khách đến: mở lịch hẹn, bấm **Tiếp đón**. Khách sẽ hiện trong hàng chờ của bác sĩ.
Khách vãng lai: đặt lịch vào khung trống hiện tại rồi tiếp đón như bình thường.

### Số hóa hồ sơ giấy (UC10)
1. **Bệnh nhân → Số hóa hồ sơ giấy**.
2. Gõ số điện thoại trên phiếu giấy. Nếu số đã có người trên hệ thống, kiểm tra kỹ: đúng người thì mở hồ sơ để cập nhật, **không** tạo trùng.
3. Nhập họ tên, năm sinh, **ngày khám cuối trên giấy** (bắt buộc), rồi bấm **Lưu hồ sơ**.
4. (Tùy chọn) **Tải ảnh scan**: JPG, PNG, WEBP hoặc PDF, tối đa 5 MB.
5. Bấm **Nhập hồ sơ tiếp theo**. Thanh tiến độ hiển thị số hồ sơ đã số hóa trên tổng 4.100.

### Thu ngân (UC19–UC23)
- **Chờ lập hóa đơn**: phiếu bác sĩ đã hoàn tất. Bấm **Lập hóa đơn**, hệ thống lấy giá đang áp dụng.
- **Giảm giá**: theo tiền hoặc %, phải ghi lý do.
- **Thu tiền**: thu được nhiều lần, bằng tiền mặt hoặc chuyển khoản (ghi mã giao dịch). "Còn nợ" luôn hiện.
- Hóa đơn đã thu tiền thì không sửa, không hủy được.

### Đối soát cuối ngày (UC24)
1. **Thu ngân → Đối soát cuối ngày**.
2. Đếm két, nhập **Tiền mặt đếm được**. Hệ thống báo khớp hay lệch; lệch thì **bắt buộc ghi lý do**.
3. Bảng **Chuyển khoản** dùng để dò với sao kê ngân hàng.
4. Thu thêm tiền mặt sau khi đã đối soát → hệ thống nhắc **Đếm lại**.

---

## Bác sĩ

1. **Khám bệnh**: hàng chờ hôm nay gồm khách lễ tân đã tiếp đón. Bấm vào khách để lập phiếu.
   - Ô đỏ đầu phiếu hiển thị **dị ứng / tiền sử**.
2. **Việc đã làm**: chọn dịch vụ.
   - Việc làm theo răng thì chọn **số răng trên sơ đồ** (ký hiệu FDI).
   - Việc khác chọn phạm vi: toàn hàm, hàm trên, hàm dưới, không theo răng.
   - Chọn bác sĩ thực hiện; doanh thu dòng đó tính cho bác sĩ này.
3. **Gói liệu trình** (niềng, implant): chọn liệu trình đang làm hoặc tạo mới. Hệ thống tự đánh số buổi.
4. **Đơn thuốc**: thuốc, liều dùng, số lượng. Kho tự trừ.
5. **Vật tư đã dùng**:
   - Vật tư theo định mức của dịch vụ tự trừ kho.
   - Dùng thêm thì **Ghi vật tư**; thực tế không dùng thì **Bỏ** (kho được hoàn lại).
6. **Hẹn tái khám**: chọn khung trống của chính mình.
7. **Hoàn tất phiếu** để lễ tân lập hóa đơn. Sửa phiếu đã hoàn tất phải nhập **lý do sửa**; mọi lần sửa đều được lưu lịch sử.

---

## Quản lý

Quản lý làm được mọi việc của lễ tân và bác sĩ, cộng thêm các mục sau.

### Báo cáo (UC29)
Chọn tháng để xem 8 báo cáo R1–R8. Đầu trang có cảnh báo khi kho có mặt hàng dưới ngưỡng.

### Kho (UC27–UC28)
Số màu đỏ trên menu **Kho** là số mặt hàng đang dưới ngưỡng.

| Việc | Cách làm |
|---|---|
| Nhập hàng | **Nhập**: số lượng, đơn giá, nhà cung cấp |
| Hàng hỏng / hết hạn | **Hủy**: bắt buộc ghi lý do, không hủy quá số tồn |
| Kiểm kê | **Kiểm kê**: nhập số đếm thực tế, hệ thống tự ghi phần chênh |
| Xem lịch sử | **Sổ kho**: mọi lần nhập/xuất, của bệnh nhân nào, tồn sau mỗi lần |
| Cảnh báo | Thẻ **Cảnh báo**: tự hết khi nhập đủ. **Đã xử lý** dùng khi đã đặt hàng mà hàng chưa về |
| Mặt hàng mới | **+ Mặt hàng**; ngưỡng cảnh báo 0 = không báo |

### Quản trị
- **Ca trực (UC25)**
  - Lưới theo tuần, bấm **+** trong ô để thêm ca. Có nút nhanh Cả ngày / Sáng / Chiều.
  - **Chép ca tuần trước sang tuần này** để xếp nhanh.
  - Lịch hẹn chỉ đặt được trong ca bác sĩ. Không xóa hay thu hẹp được ca đang có lịch hẹn.
- **Bảng giá & dịch vụ (UC26)**
  - **Đổi giá**: nhập giá mới và ngày áp dụng (từ hôm nay trở đi). Hóa đơn đã lập giữ giá cũ.
  - Giá hẹn chưa tới ngày thì xóa được.
  - **Định mức**: vật tư tự trừ mỗi lần làm dịch vụ.
- **Nhân viên (UC30)**
  - Thêm nhân viên, rồi bấm **Tài khoản** để tạo tên đăng nhập và mật khẩu (≥ 8 ký tự, có chữ và số).
  - **Khóa tài khoản** có hiệu lực ngay.
  - Nhân viên nghỉ việc: bỏ chọn "Đang làm việc". Bác sĩ còn lịch hẹn thì phải chuyển lịch trước.
- **Ghế:** tạm ngừng ghế khi bảo trì (phải chuyển lịch hẹn của ghế sang ghế khác trước).

---

## Câu hỏi thường gặp

| Tình huống | Cách xử lý |
|---|---|
| "Bác sĩ không có ca trực…" khi đặt lịch | Quản lý thêm ca trực cho ngày đó |
| Không thấy khung trống | Hết ghế hoặc bác sĩ đã kín lịch; chọn bác sĩ / ngày khác |
| Cần sửa hóa đơn đã thu tiền | Chưa hỗ trợ (cần quy trình hoàn tiền — QĐ-11); báo Quản lý |
| Đăng nhập báo "Tài khoản đã bị khóa" | Liên hệ Quản lý |
