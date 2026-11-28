# Đặc tả tổng quan — Phòng khám nha khoa

> Nguồn: đặc tả do chủ dự án cung cấp (nguyên văn, đã chỉnh định dạng).
> Mẫu sổ hẹn, phiếu điều trị, bảng giá: xem `dac-ta-phong-kham.md` (chưa có trong repo).

## Quy mô
- Một cơ sở, tầng một là quầy lễ tân, tầng hai là phòng điều trị.
- Ba ghế máy, nhân viên gọi là Ghế 1, Ghế 2, Ghế 3.
- Bốn bác sĩ, trong đó một người làm bán thời gian ba ngày mỗi tuần.
- Hai lễ tân, chia ca sáng và ca chiều.
- Mở 8h–20h, Chủ nhật tới 17h; khung hẹn 30 phút.
- Mỗi ngày 72 khung, lấp được 40–50.

## Đang chạy bằng gì
- Một quyển sổ hẹn giấy khổ A3 đặt ở quầy.
- Một file Excel bảng giá trên máy quầy.
- Phiếu điều trị in sẵn, bác sĩ viết tay.
- Khoảng 4.100 hồ sơ giấy tích từ năm 2019.

## Bốn vai
- **Bệnh nhân:** gọi điện đặt lịch, đọc số điện thoại khi tới, trả tiền.
- **Lễ tân:** tìm khung trống, ghi sổ, gọi nhắc, tra giá, lập hóa đơn, thu tiền.
- **Bác sĩ:** khám, viết phiếu điều trị, kê thuốc, hẹn buổi sau.
- **Quản lý:** xếp ca trực, chia tiền theo bác sĩ, sửa bảng giá, theo dõi nợ và vật tư.

## Một lượt khám đi qua những bước này
1. Khách gọi điện, nói muốn làm gì và muốn bác sĩ nào.
2. Lễ tân lật sổ tìm ô trống của bác sĩ đó, còn ghế thì nhận.
3. Ghi vào ô: tên, số điện thoại, việc cần làm, tên bác sĩ.
4. Hôm trước gọi nhắc một lượt; ai không nghe máy thì nhắn tin.
5. Khách tới, lễ tân hỏi số điện thoại rồi rút hồ sơ giấy ra.
6. Bác sĩ khám, viết phiếu điều trị: ngày, giờ, ghế, tên mình.
7. Mỗi việc đã làm ghi một dòng, kèm làm ở răng số mấy.
8. Cần thuốc thì ghi tên thuốc, liều dùng và số lượng.
9. Việc kéo dài nhiều buổi thì ghi là thuộc liệu trình nào, buổi thứ mấy.
10. Lễ tân mở Excel tra giá từng dòng rồi cộng tay ra tổng.
11. Khách trả tiền; trả thiếu thì ghi số còn nợ ra góc phiếu.
12. Hẹn lần sau, ghi luôn vào sổ hẹn.
13. Cuối ngày đếm tiền trong két, so với các phiếu trong ngày.

## Luật phòng khám đang theo
- Nhận biết bệnh nhân bằng số điện thoại; trùng tên là chuyện thường.
- Một lịch hẹn gắn đúng một bác sĩ, một ghế, một khung 30 phút.
- Cùng một ghế, hoặc cùng một bác sĩ, không được có hai lịch trùng giờ.
- Một lần khám làm được nhiều việc; mỗi việc phải ghi ở răng số mấy.
- Bảng giá có đổi theo thời gian; hóa đơn đã lập thì giữ nguyên giá lúc làm.
- Niềng răng và implant kéo dài nhiều buổi, gom thành một liệu trình, tiền trả theo đợt.
- Thuốc kê theo từng lần khám, ghi liều dùng và số lượng.
- Một hóa đơn thu được nhiều lần, mỗi lần ghi tiền mặt hay chuyển khoản.
- Lúc nào cũng phải biết một hóa đơn còn nợ bao nhiêu.
- Hủy lịch thì ghi lý do, ai hủy và lúc nào.
- Bác sĩ có ca trực theo ngày; lịch chỉ xếp vào ca bác sĩ đó trực.
- Luật buộc giữ hồ sơ bệnh nhân năm năm.
- Phiếu điều trị sửa lại thì phải biết ai sửa, lúc nào.
- Vật tư trừ đi khi dùng; xuống dưới ngưỡng thì phải báo để đặt thêm.

## Ba chỗ chính phòng khám cũng làm mỗi lần một kiểu
- Có buổi hai bác sĩ cùng làm cho một khách, hồ sơ ghi hai tên.
- Trẻ dưới 15 tuổi chưa có số riêng, lễ tân ghi số của mẹ, nên hai chị em chung một số.
- Giảm giá có hóa đơn ghi ở tổng, có hóa đơn ghi ở từng dòng dịch vụ.

→ Cách xử lý: xem `database/quyet-dinh.md`.

## Tám câu quản lý hỏi hằng tháng
1. Tháng này mỗi bác sĩ làm ra bao nhiêu tiền.
2. Ghế nào trống nhiều nhất, vào khung giờ nào.
3. Bệnh nhân nào quá sáu tháng chưa quay lại.
4. Việc gì hay bị hủy lịch nhất, vì lý do gì.
5. Tổng số tiền khách còn nợ, chia theo từng người.
6. Liệu trình nào đang dở, còn mấy buổi nữa.
7. Thuốc hay vật tư nào sắp hết.
8. So với tháng trước, doanh thu tăng giảm bao nhiêu phần trăm.
