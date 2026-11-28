# Database `NhaKhoaAZ`

PostgreSQL 17 chạy trong Docker, container `nhakhoa-postgres`. Tên database có chữ hoa nên **luôn đặt trong ngoặc kép**: `"NhaKhoaAZ"`.
Lý do của từng thiết kế: [quyet-dinh.md](../database/quyet-dinh.md) (QĐ-01…17).

## 1. File SQL

| File | Nội dung | Chạy khi |
|---|---|---|
| `01_tao_database.sql` | Tạo DB, đặt múi giờ | DB mới (kết nối DB `postgres`) |
| `02_schema.sql` | 28 bảng, enum, hàm & trigger gốc | DB mới |
| `03_views_bao_cao.sql` | View tổng hợp, báo cáo R1–R8 | DB mới |
| `04_du_lieu_mac_dinh.sql` | Ghế, giờ mở cửa, lý do hủy | DB mới |
| `05_sua_loi_rang_buoc.sql` | Migration L1–L7 | Sau 04 |
| `06_giai_doan_2.sql` | Migration G1–G6 (nhắc lịch, đặt giá, giữ lịch, kho, đối soát) | Sau 05 |
| `90_du_lieu_mau.sql` | Dữ liệu demo ("hôm nay" = 28/11/2026, mật khẩu `NhaKhoaAZ@2026`) | Tùy chọn, DB mới, sau migration cuối |
| `98_kiem_tra_du_lieu.sql` | 34 phép kiểm tra chỉ đọc, mọi dòng phải `OK` | Bất kỳ lúc nào |
| `99_kiem_thu.sql` | Kiểm thử luật trên bảng trống, tự `ROLLBACK` | Sau mỗi lần đổi schema |

Ví dụ chạy một file:
```bash
docker exec -i nhakhoa-postgres sh -c 'psql -U "$POSTGRES_USER" -d NhaKhoaAZ -v ON_ERROR_STOP=1' < database/06_giai_doan_2.sql
```

## 2. Nhóm bảng

| Nhóm | Bảng |
|---|---|
| Nhân sự & cơ sở | `nhan_vien`, `tai_khoan`, `ghe`, `gio_mo_cua`, `ngay_nghi`, `ca_truc` |
| Bệnh nhân | `benh_nhan` (SĐT không duy nhất — QĐ-02; `anh_scan_url` = tên file trong `uploads/scan`) |
| Dịch vụ & giá | `danh_muc_dich_vu`, `bang_gia` (khoảng hiệu lực, EXCLUDE chống chồng), `dinh_muc_vat_tu` |
| Lịch hẹn | `lich_hen`, `ly_do_huy`, `nhac_lich`, `tin_nhan_sms` |
| Điều trị | `phieu_dieu_tri`, `phieu_dieu_tri_bac_si`, `chi_tiet_dieu_tri`, `don_thuoc`, `vat_tu_su_dung`, `lich_su_phieu_dieu_tri`, `lieu_trinh` |
| Kho | `mat_hang`, `giao_dich_kho` (sổ kho chỉ ghi thêm), `canh_bao_ton_kho` |
| Tiền | `hoa_don`, `chi_tiet_hoa_don` (giá chép lúc lập), `thanh_toan`, `doi_soat_cuoi_ngay` |

## 3. Hàm gọi từ API

| Hàm | Việc |
|---|---|
| `fn_gia_dich_vu(dv, ngay)` | Giá hiệu lực tại một ngày |
| `fn_lap_hoa_don(phieu, nguoi)` / `fn_lap_hoa_don_lieu_trinh` | Lập hóa đơn, chép giá |
| `fn_giam_gia_tong(hd, so_tien, ly_do, nguoi)` | Giảm ở tổng, phân bổ xuống dòng (QĐ-03) |
| `fn_ghi_nhac_lich(lich, nv, ket_qua, ghi_chu)` | Ghi cuộc gọi; xác nhận lịch; xếp SMS (QĐ-12) |
| `fn_dat_gia(dv, gia, tu, nguoi, ghi_chu)` / `fn_xoa_gia_hen(id)` | Bảng giá (QĐ-13) |
| `fn_kiem_ke(mh, so_dem, nv, ghi_chu)` | Bút toán chênh lệch kiểm kê (QĐ-15) |
| `fn_bc_r2_khung_trong(tu, den)` | Báo cáo R2 |
| `f_khong_dau(text)` | Tìm tên không dấu |

## 4. Trigger chính (luật tự động)

| Trigger function | Bảng | Luật |
|---|---|---|
| `trg_kiem_tra_lich_hen` | `lich_hen` | Bác sĩ đang làm, ghế hoạt động, ngày không nghỉ, trong giờ mở cửa, trong ca trực |
| `trg_phieu_*`, `trg_bang_con_phieu_khoa` | phiếu + bảng con | Phiếu đi qua lịch hẹn; phiếu đã hoàn tất phải "mở sửa" và được lưu vết (QĐ-10) |
| `trg_ct_dieu_tri_truoc/sau` | `chi_tiet_dieu_tri` | Đánh số buổi liệu trình; thêm bác sĩ cùng làm; trừ vật tư theo định mức |
| `trg_ghi_so_kho`, `trg_chi_ghi_them`, `trg_kiem_tra_ton_kho` | thuốc / vật tư / sổ kho | Trừ và hoàn kho, sổ chỉ ghi thêm, cảnh báo dưới ngưỡng |
| `trg_gdk_huy_khong_vuot_ton` | `giao_dich_kho` | Hủy hỏng không vượt tồn |
| `trg_khoa_chi_tiet_hoa_don`, `trg_kiem_tra_huy_hoa_don`, `trg_kiem_tra_thanh_toan`, `trg_khoa_thanh_toan` | hóa đơn / thu tiền | Không thu vượt nợ; tiền đã thu bất biến (QĐ-11) |
| `trg_doi_soat` | `doi_soat_cuoi_ngay` | Tự tính tiền hệ thống; lệch phải có ghi chú |
| `trg_ca_truc_giu_lich`, `trg_nhan_vien_giu_lich`, `trg_ghe_giu_lich` | ca / nhân viên / ghế | Không làm rơi lịch hẹn đang chờ (QĐ-14) |

## 5. View

| View | Dùng cho |
|---|---|
| `v_hoa_don_tong_hop` | Tổng, đã thu, còn nợ (tính ra, không lưu — QĐ-06) |
| `v_ton_kho` | Tồn = SUM sổ kho, cờ dưới ngưỡng |
| `v_bc_r1` … `v_bc_r8` (trừ R2) | Báo cáo tháng |

## 6. Quy trình đổi schema

1. Tạo file migration mới, số tiếp theo **dưới 90**, ví dụ `07_….sql`. Bọc trong `BEGIN … COMMIT`, dùng `CREATE OR REPLACE` / `DROP TRIGGER IF EXISTS` để chạy lại được. **Không sửa** file migration đã chạy.
2. Chạy migration trên `NhaKhoaAZ`.
3. Thêm phép thử vào `99_kiem_thu.sql`; chạy 99 rồi 98.
4. Chạy `npm run db:codegen`, sau đó `npm run typecheck` để thấy những chỗ cần sửa.
5. Ràng buộc mới có tên thì thêm thông báo vào `THONG_BAO_RANG_BUOC` (`apps/api/src/common/loi.filter.ts`).
6. Ghi quyết định vào `database/quyet-dinh.md`.
7. Thử dựng lại từ đầu (01 → migration cuối → 90 → 98 → 99) trên một DB nháp.

Skill `/doi-schema-db` hướng dẫn từng bước.

## 7. Database trên cloud (Neon)

- **Project:** Neon, vùng `ap-southeast-1` (Singapore), PostgreSQL 18, database `neondb`, branch `production`.
- **API dev** dùng Neon qua `DATABASE_URL` trong `apps/api/.env`, kết nối **trực tiếp** (host không có `-pooler`). Muốn dùng cổng pooler cũng được: API tự bỏ tham số `options` và dựa vào `ALTER DATABASE … SET timezone`.
- **Test e2e** vẫn sao chép từ Docker trên máy qua `DATABASE_URL_LOCAL` (`apps/api/scripts/tao-db-test.mjs`).
- **Kiểm tra dữ liệu `98_…`** chạy được trên Neon. **Kiểm thử luật `99_…` chỉ chạy trên Docker local**, vì nó dùng `session_replication_role` mà Neon không cấp cho tài khoản thường.
- **Chép lại toàn bộ từ Docker lên một database trống:**
  ```bash
  DICH_URL='<chuỗi kết nối Neon, không pooler>' sh database/chuyen-len-cloud.sh
  ```
  Script nạp dữ liệu trước rồi mới tạo trigger, nên trigger không chạy lại lúc nạp. Database đích đã có dữ liệu thì script tự dừng.
- **Migration mới:** chạy trên cả Docker local và Neon:
  ```bash
  docker exec -i -e DICH_URL='…' nhakhoa-postgres sh -c 'psql "$DICH_URL" -v ON_ERROR_STOP=1' < database/07_….sql
  ```
- **Bảo mật:** chuỗi kết nối Neon có mật khẩu, chỉ để trong `apps/api/.env`. Lộ ra ngoài thì vào Neon → Connect → **Reset password**.
- **Gói miễn phí:** dung lượng 0,5 GB. Sau khoảng 5 phút không có truy cập, database tự ngủ; lần truy cập sau chậm vài giây.

## 8. Dựng lại database demo

```bash
docker exec nhakhoa-postgres sh -c 'psql -U "$POSTGRES_USER" -d postgres -c "DROP DATABASE \"NhaKhoaAZ\" WITH (FORCE)"'
# rồi chạy 01 (trên DB postgres) → 02 → 03 → 04 → 05 → 06 → 90
```

**Lưu ý:** lệnh trên xóa toàn bộ dữ liệu đang dùng. Chỉ làm với dữ liệu demo.
