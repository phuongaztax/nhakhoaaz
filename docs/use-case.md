# Use case — Hệ thống quản lý phòng khám nha khoa

> Nguồn: [docs/specs/dac-ta-tong-quan.md](specs/dac-ta-tong-quan.md)
> Sơ đồ: [docs/diagrams/use-case.svg](diagrams/use-case.svg) · mã PlantUML ở mục 6
> Quyết định cho 3 chỗ "mỗi lần một kiểu": [database/quyet-dinh.md](../database/quyet-dinh.md)

![Sơ đồ use case](diagrams/use-case.svg)

---

## 1. Tác nhân (Actor)

| Tác nhân | Loại | Vai trò trong hệ thống |
|---|---|---|
| **Lễ tân** | Chính | Đặt, đổi, hủy và nhắc lịch; tiếp đón; lập hóa đơn; thu tiền; đối soát két |
| **Bác sĩ** | Chính | Xem lịch sử, lập/sửa phiếu điều trị, kê thuốc, gắn liệu trình, hẹn tái khám |
| **Quản lý** | Chính | Xếp ca, bảng giá, kho thuốc/vật tư, nhân viên/ghế, công nợ, báo cáo |
| **Bệnh nhân** | Phụ | Không dùng hệ thống trực tiếp (xem GĐ-01); tham gia khi đặt lịch qua điện thoại và khi trả tiền |
| **Dịch vụ SMS** | Hệ thống ngoài | Gửi tin nhắn nhắc lịch cho người không nghe máy |

---

## 2. Danh sách use case

### 2.1 Lịch hẹn
| Mã | Use case | Tác nhân | Quan hệ |
|---|---|---|---|
| UC01 | Tìm khung trống | (dùng chung) | được UC02, UC03 «include» |
| UC02 | Đặt lịch hẹn | Lễ tân, Bệnh nhân | «include» UC01, UC07 |
| UC03 | Đổi lịch hẹn | Lễ tân | «include» UC01 |
| UC04 | Hủy lịch hẹn | Lễ tân | — |
| UC05 | Nhắc lịch hẹn | Lễ tân | được UC06 «extend» |
| UC06 | Gửi tin nhắn nhắc lịch | Dịch vụ SMS | «extend» UC05 khi khách không nghe máy |

### 2.2 Bệnh nhân & tiếp đón
| Mã | Use case | Tác nhân | Quan hệ |
|---|---|---|---|
| UC07 | Tra cứu bệnh nhân theo số điện thoại | (dùng chung) | được UC02, UC09 «include» |
| UC08 | Đăng ký / cập nhật hồ sơ bệnh nhân | Lễ tân | — |
| UC09 | Tiếp đón bệnh nhân (check-in) | Lễ tân | «include» UC07 |
| UC10 | Số hóa hồ sơ giấy cũ | Lễ tân | — |

### 2.3 Khám & điều trị
| Mã | Use case | Tác nhân | Quan hệ |
|---|---|---|---|
| UC11 | Xem lịch sử điều trị | Bác sĩ | — |
| UC12 | Lập phiếu điều trị | Bác sĩ | «include» UC13 |
| UC13 | Ghi dịch vụ theo răng | — | được UC12 «include» |
| UC14 | Kê đơn thuốc | — | «extend» UC12 khi cần thuốc |
| UC15 | Gắn vào liệu trình | — | «extend» UC12 khi việc kéo dài nhiều buổi |
| UC16 | Ghi vật tư sử dụng | — | «extend» UC12 |
| UC17 | Hẹn buổi tái khám | — | «extend» UC12 |
| UC18 | Sửa phiếu điều trị (lưu vết) | Bác sĩ | — |

### 2.4 Thanh toán
| Mã | Use case | Tác nhân | Quan hệ |
|---|---|---|---|
| UC19 | Lập hóa đơn | Lễ tân | «include» UC20 |
| UC20 | Tra giá dịch vụ | — | được UC19 «include» |
| UC21 | Áp dụng giảm giá | — | «extend» UC19 |
| UC22 | Thu tiền (tiền mặt / chuyển khoản) | Lễ tân, Bệnh nhân | — |
| UC23 | Tra cứu công nợ | Lễ tân, Quản lý | — |
| UC24 | Đối soát tiền cuối ngày | Lễ tân | — |

### 2.5 Quản trị & báo cáo
| Mã | Use case | Tác nhân | Quan hệ |
|---|---|---|---|
| UC25 | Xếp ca trực | Quản lý | — |
| UC26 | Quản lý bảng giá | Quản lý | — |
| UC27 | Quản lý kho thuốc & vật tư | Quản lý | — |
| UC28 | Nhận cảnh báo tồn kho dưới ngưỡng | Quản lý | do UC14/UC16 kích hoạt |
| UC29 | Xem báo cáo thống kê (R1–R8) | Quản lý | — |
| UC30 | Quản lý nhân viên, ghế, tài khoản | Quản lý | — |

**Báo cáo trong UC29** (đúng 8 câu quản lý hỏi hằng tháng):

| Mã | Câu hỏi | Lấy dữ liệu từ |
|---|---|---|
| R1 | Tháng này mỗi bác sĩ làm ra bao nhiêu tiền | Dòng dịch vụ (bác sĩ thực hiện, thành tiền sau giảm) — xem QĐ-01, QĐ-03 |
| R2 | Ghế nào trống nhiều nhất, vào khung giờ nào | Lịch hẹn so với toàn bộ khung giờ mở cửa |
| R3 | Bệnh nhân nào quá 6 tháng chưa quay lại | Ngày khám gần nhất của từng bệnh nhân |
| R4 | Việc gì hay bị hủy lịch nhất, vì lý do gì | Lịch hẹn đã hủy + dịch vụ dự kiến + lý do |
| R5 | Tổng tiền khách còn nợ, chia theo từng người | Hóa đơn: tổng phải trả − tổng đã thu |
| R6 | Liệu trình nào đang dở, còn mấy buổi | Liệu trình: số buổi dự kiến − số buổi đã làm |
| R7 | Thuốc hay vật tư nào sắp hết | Tồn kho ≤ ngưỡng |
| R8 | Doanh thu tăng giảm bao nhiêu % so với tháng trước | Doanh thu đã lập hóa đơn trong hai tháng |

---

## 3. Đặc tả tóm tắt các use case chính

### UC02 — Đặt lịch hẹn
- **Kích hoạt:** khách gọi điện; hoặc khách tới không hẹn trước (xem GĐ-07).
- **Luồng chính:**
  1. Lễ tân nhập số điện thoại → hệ thống tra bệnh nhân (UC07). Nếu chưa có hồ sơ thì tạo nhanh (tên + SĐT).
  2. Lễ tân chọn việc cần làm, bác sĩ mong muốn (có thể "bác sĩ nào cũng được") và ngày.
  3. Hệ thống tìm khung trống (UC01): bác sĩ **có ca trực**, bác sĩ **chưa có lịch** ở khung đó, còn **ít nhất một ghế trống**.
  4. Lễ tân chọn khung; hệ thống tự gán ghế trống (lễ tân có thể đổi ghế).
  5. Hệ thống lưu lịch hẹn ở trạng thái *Đã đặt*.
- **Ràng buộc:** mỗi lịch hẹn gắn đúng 1 bác sĩ, 1 ghế, 1 khung 30 phút. Không được trùng bác sĩ hay trùng ghế ở cùng khung; cơ sở dữ liệu cũng phải chặn việc này.

### UC04 — Hủy lịch hẹn
- Phải nhập **lý do** (chọn từ danh mục, có thêm ô ghi chú), **ai hủy** (bệnh nhân hay phòng khám) và **nhân viên ghi nhận**. Hệ thống tự lưu **thời điểm hủy**.
- Lịch đã hủy không bị xóa, nhờ vậy báo cáo R4 có dữ liệu.

### UC05/UC06 — Nhắc lịch
- Mỗi ngày hệ thống lập danh sách các lịch hẹn của ngày hôm sau.
- Lễ tân gọi và đánh dấu kết quả: *Đã xác nhận* / *Không nghe máy* / *Xin đổi* / *Xin hủy*.
- *Không nghe máy* thì gửi SMS qua Dịch vụ SMS (UC06), có lưu trạng thái gửi.

### UC09 — Tiếp đón
- Lễ tân hỏi SĐT, chọn đúng người trong danh sách trùng số theo tên và năm sinh (QĐ-02), rồi chuyển lịch hẹn sang *Đã đến*.
- Bác sĩ phụ trách thấy bệnh nhân trong hàng chờ của mình.

### UC12 — Lập phiếu điều trị
- Phiếu tự lấy ngày, giờ, ghế và bác sĩ từ lịch hẹn. Bác sĩ có thể thêm **bác sĩ cùng làm** (QĐ-01).
- **UC13 (bắt buộc):** mỗi việc là một dòng gồm dịch vụ, **số răng** (theo ký hiệu FDI, có thể để "toàn hàm" hoặc "không theo răng" cho các việc như cạo vôi) và bác sĩ thực hiện.
- **UC14:** thuốc gồm tên thuốc, liều dùng, số lượng. Khi lưu, hệ thống trừ kho thuốc.
- **UC15:** chọn liệu trình đang mở, hoặc tạo liệu trình mới. Hệ thống tự đánh số buổi thứ mấy.
- **UC16:** vật tư dùng thêm. Khi lưu thì trừ kho; nếu tồn kho xuống dưới ngưỡng thì phát cảnh báo (UC28).
- **UC17:** chọn khung trống của chính bác sĩ cho buổi sau. Hệ thống tạo lịch hẹn mới theo cùng luật với UC02.

### UC18 — Sửa phiếu điều trị
- Không ghi đè. Mỗi lần sửa lưu lại phiên bản cũ, **người sửa**, **thời điểm** và lý do sửa.
- Phiếu đã có hóa đơn: sửa phần chuyên môn được, nhưng **không** làm thay đổi giá trên hóa đơn đã lập.

### UC19 — Lập hóa đơn
- Lập từ phiếu điều trị. Hệ thống lấy **giá đang hiệu lực tại thời điểm làm** (UC20) và **chép giá vào dòng hóa đơn** (snapshot); sau này đổi bảng giá cũng không ảnh hưởng.
- Thuốc đã kê cũng được tính vào hóa đơn.
- Giảm giá (UC21): xem QĐ-03.

### UC22 — Thu tiền
- Một hóa đơn thu được nhiều lần. Mỗi lần thu ghi số tiền, **hình thức (tiền mặt / chuyển khoản)**, thời điểm và người thu.
- **Còn nợ = tổng phải trả − tổng đã thu.** Con số này được tính ra và luôn hiển thị.

### UC24 — Đối soát cuối ngày
- Hệ thống cộng **tiền mặt** đã thu trong ngày. Lễ tân nhập số tiền đếm được trong két, hệ thống ghi chênh lệch (nếu có) kèm ghi chú.
- Khoản chuyển khoản được liệt kê riêng để đối chiếu với sao kê.

---

## 4. Giả định (những chỗ đặc tả không nói)

| Mã | Giả định | Lý do |
|---|---|---|
| GĐ-01 | Giai đoạn 1 **không** có cổng đặt lịch online cho bệnh nhân; bệnh nhân vẫn gọi điện, lễ tân thao tác trên hệ thống. | Đặc tả chỉ nói bệnh nhân gọi điện; tránh mở rộng phạm vi. |
| GĐ-02 | Mọi use case nội bộ đều yêu cầu **đăng nhập**, phân quyền theo vai trò (Lễ tân / Bác sĩ / Quản lý). Sơ đồ không vẽ "Đăng nhập" cho gọn. | Cần biết "ai hủy", "ai sửa", "ai thu". |
| GĐ-03 | Quản lý có thể làm mọi việc của lễ tân khi cần (trực thay). | Phòng khám nhỏ, chỉ có 2 lễ tân. |
| GĐ-04 | Khung giờ: 8:00–20:00 là 24 khung/ghế (72 khung/ngày); Chủ nhật 8:00–17:00 là 18 khung/ghế (54 khung). Khung cuối bắt đầu 19:30 (CN 16:30). | Khớp với con số "72 khung" trong đặc tả. |
| GĐ-05 | Việc cần hơn 30 phút thì đặt **nhiều lịch hẹn liên tiếp** (cùng bác sĩ, cùng ghế), liên kết với nhau. | Giữ đúng luật "một lịch hẹn = một khung 30 phút". |
| GĐ-06 | Ca trực bác sĩ ghi theo ngày, có giờ bắt đầu và kết thúc. Bác sĩ bán thời gian chỉ có ca vào 3 ngày làm việc. Ca lễ tân (sáng/chiều) cũng được xếp nhưng **không** ảnh hưởng việc đặt lịch. | Luật "lịch chỉ xếp vào ca bác sĩ đó trực". |
| GĐ-07 | Khách tới không hẹn trước được đặt lịch ngay vào khung trống hiện tại, rồi tiếp đón như bình thường. | Mọi lượt khám đều đi qua lịch hẹn, giúp số liệu ghế (R2) đúng. |
| GĐ-08 | Trạng thái lịch hẹn: *Đã đặt → Đã xác nhận → Đã đến → Đã khám*, hoặc *Đã hủy* / *Không đến*. Hết ngày mà chưa tiếp đón thì đánh dấu *Không đến*. | Cần cho nhắc lịch, R2 và R4. |
| GĐ-09 | Số răng ghi theo **ký hiệu FDI** (11–48 răng vĩnh viễn, 51–85 răng sữa). | Chuẩn nha khoa phổ biến ở Việt Nam. |
| GĐ-10 | Liệu trình (niềng, implant) có **giá trọn gói chốt lúc tạo** và số buổi dự kiến. Mỗi liệu trình có **một hóa đơn**, khách trả theo đợt bằng nhiều lần thu (UC22). Các buổi trong liệu trình không tính tiền riêng, trừ khi phát sinh dịch vụ ngoài gói. | Khớp với luật "một hóa đơn thu nhiều lần" và "tiền trả theo đợt". |
| GĐ-11 | Phòng khám **có kho thuốc**: thuốc kê được bán tại chỗ, tính vào hóa đơn và trừ kho. | Câu R7 hỏi "thuốc hay vật tư nào sắp hết". |
| GĐ-12 | Mỗi dịch vụ có **định mức vật tư mặc định**, tự trừ kho khi ghi dịch vụ; bác sĩ chỉnh hoặc thêm được (UC16). | Bác sĩ không phải ghi tay mọi vật tư. |
| GĐ-13 | Cảnh báo tồn kho là thông báo trong hệ thống gửi Quản lý, hiện ở trang chủ và trong báo cáo R7. | Đặc tả chỉ nói "phải báo". |
| GĐ-14 | Hồ sơ bệnh nhân, phiếu điều trị và hóa đơn **không xóa cứng**; tối thiểu giữ 5 năm kể từ lần khám cuối. | Luật lưu hồ sơ 5 năm. |
| GĐ-15 | 4.100 hồ sơ giấy được **số hóa dần** (UC10): bắt buộc nhập tên, SĐT, năm sinh, ngày khám cuối; ảnh scan phiếu là tùy chọn. Bệnh nhân cũ quay lại thì số hóa ngay lúc tiếp đón. | Không thể nhập hết 4.100 hồ sơ trước khi chạy hệ thống. |
| GĐ-16 | Doanh thu tính theo **hóa đơn đã lập** (dồn tích), không theo tiền đã thu. Tiền thực thu xem riêng ở công nợ và đối soát. | R1 và R8 hỏi về "làm ra bao nhiêu" chứ không hỏi "thu được bao nhiêu". |
| GĐ-17 | Dịch vụ SMS là nhà cung cấp bên ngoài (chưa chọn). Nếu chưa tích hợp, lễ tân tự nhắn tin và đánh dấu "đã nhắn". | Đặc tả chỉ nói "nhắn tin". |
| GĐ-18 | Mẫu sổ hẹn, phiếu điều trị, bảng giá (`dac-ta-phong-kham.md`) **chưa có trong repo**. Các trường dữ liệu ở trên suy ra từ phần mô tả quy trình; cần đối chiếu lại khi có mẫu. | Thiếu tài liệu. |

---

## 5. Ánh xạ quy trình hiện tại → use case

| # | Bước trong quy trình giấy | Use case |
|---|---|---|
| 1–3 | Khách gọi → lật sổ tìm ô trống → ghi sổ | UC02 (UC01, UC07) |
| 4 | Gọi nhắc hôm trước, không nghe thì nhắn | UC05, UC06 |
| 5 | Hỏi SĐT, rút hồ sơ | UC09 (UC07), UC11 |
| 6–9 | Bác sĩ viết phiếu, dịch vụ theo răng, thuốc, liệu trình | UC12 (UC13–UC16) |
| 10 | Tra giá Excel, cộng tay | UC19 (UC20, UC21) |
| 11 | Trả tiền, ghi nợ góc phiếu | UC22, UC23 |
| 12 | Hẹn lần sau | UC17 |
| 13 | Đếm két cuối ngày | UC24 |

---

## 6. Mã nguồn sơ đồ (PlantUML)

```plantuml
@startuml
left to right direction
skinparam packageStyle rectangle
actor "Lễ tân" as LT
actor "Bệnh nhân" as BN
actor "Bác sĩ" as BS
actor "Quản lý" as QL
actor "Dịch vụ SMS" as SMS <<hệ thống ngoài>>

rectangle "Hệ thống quản lý phòng khám nha khoa" {
  package "Lịch hẹn" {
    usecase "UC01 Tìm khung trống" as UC01
    usecase "UC02 Đặt lịch hẹn" as UC02
    usecase "UC03 Đổi lịch hẹn" as UC03
    usecase "UC04 Hủy lịch hẹn" as UC04
    usecase "UC05 Nhắc lịch hẹn" as UC05
    usecase "UC06 Gửi tin nhắn nhắc lịch" as UC06
  }
  package "Bệnh nhân & tiếp đón" {
    usecase "UC07 Tra cứu BN theo SĐT" as UC07
    usecase "UC08 Đăng ký / cập nhật hồ sơ BN" as UC08
    usecase "UC09 Tiếp đón bệnh nhân" as UC09
    usecase "UC10 Số hóa hồ sơ giấy cũ" as UC10
  }
  package "Khám & điều trị" {
    usecase "UC11 Xem lịch sử điều trị" as UC11
    usecase "UC12 Lập phiếu điều trị" as UC12
    usecase "UC13 Ghi dịch vụ theo răng" as UC13
    usecase "UC14 Kê đơn thuốc" as UC14
    usecase "UC15 Gắn vào liệu trình" as UC15
    usecase "UC16 Ghi vật tư sử dụng" as UC16
    usecase "UC17 Hẹn buổi tái khám" as UC17
    usecase "UC18 Sửa phiếu điều trị" as UC18
  }
  package "Thanh toán" {
    usecase "UC19 Lập hóa đơn" as UC19
    usecase "UC20 Tra giá dịch vụ" as UC20
    usecase "UC21 Áp dụng giảm giá" as UC21
    usecase "UC22 Thu tiền" as UC22
    usecase "UC23 Tra cứu công nợ" as UC23
    usecase "UC24 Đối soát tiền cuối ngày" as UC24
  }
  package "Quản trị & báo cáo" {
    usecase "UC25 Xếp ca trực" as UC25
    usecase "UC26 Quản lý bảng giá" as UC26
    usecase "UC27 Quản lý kho thuốc & vật tư" as UC27
    usecase "UC28 Nhận cảnh báo tồn kho" as UC28
    usecase "UC29 Xem báo cáo thống kê" as UC29
    usecase "UC30 Quản lý nhân viên, ghế, tài khoản" as UC30
  }
}

LT --> UC02
LT --> UC03
LT --> UC04
LT --> UC05
LT --> UC08
LT --> UC09
LT --> UC10
LT --> UC19
LT --> UC22
LT --> UC23
LT --> UC24
BN --> UC02
BN --> UC22
UC06 --> SMS
BS --> UC11
BS --> UC12
BS --> UC18
QL --> UC23
QL --> UC25
QL --> UC26
QL --> UC27
QL --> UC28
QL --> UC29
QL --> UC30

UC02 ..> UC01 : <<include>>
UC03 ..> UC01 : <<include>>
UC02 ..> UC07 : <<include>>
UC09 ..> UC07 : <<include>>
UC12 ..> UC13 : <<include>>
UC19 ..> UC20 : <<include>>
UC06 ..> UC05 : <<extend>>
UC21 ..> UC19 : <<extend>>
UC14 ..> UC12 : <<extend>>
UC15 ..> UC12 : <<extend>>
UC16 ..> UC12 : <<extend>>
UC17 ..> UC12 : <<extend>>

note right of UC29
  R1 Doanh thu theo bác sĩ
  R2 Ghế / khung giờ trống
  R3 BN quá 6 tháng chưa quay lại
  R4 Việc hay bị hủy & lý do
  R5 Công nợ theo bệnh nhân
  R6 Liệu trình đang dở
  R7 Thuốc / vật tư sắp hết
  R8 Doanh thu so tháng trước (%)
end note
@enduml
```
