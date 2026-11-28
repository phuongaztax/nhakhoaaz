-- =====================================================================
-- 99_kiem_thu.sql — Kiểm thử luật nghiệp vụ trên NhaKhoaAZ
-- Chạy trong 1 transaction và ROLLBACK ở cuối: KHÔNG để lại dữ liệu.
-- Mỗi khối in "OK ..." nếu đúng; sai sẽ RAISE và dừng.
-- =====================================================================
\set ON_ERROR_STOP 1
BEGIN;

-- Làm việc trên bảng trống: TRUNCATE nằm trong transaction nên ROLLBACK cuối file
-- trả lại nguyên dữ liệu (kể cả dữ liệu mẫu). Giữ danh mục ghế, giờ mở cửa, lý do hủy.
TRUNCATE nhan_vien, tai_khoan, ngay_nghi, ca_truc, benh_nhan, danh_muc_dich_vu, bang_gia,
         mat_hang, dinh_muc_vat_tu, lieu_trinh, lich_hen, nhac_lich, tin_nhan_sms,
         phieu_dieu_tri, phieu_dieu_tri_bac_si, chi_tiet_dieu_tri, don_thuoc, vat_tu_su_dung,
         lich_su_phieu_dieu_tri, giao_dich_kho, canh_bao_ton_kho, hoa_don, chi_tiet_hoa_don,
         thanh_toan, doi_soat_cuoi_ngay
         RESTART IDENTITY CASCADE;

-- Id tự sinh không trùng với id gán tay bên dưới (ALTER ... RESTART cũng bị ROLLBACK)
ALTER TABLE lich_hen ALTER COLUMN id RESTART WITH 1000;
ALTER TABLE hoa_don  ALTER COLUMN id RESTART WITH 1;

-- Helper: chạy câu lệnh, kỳ vọng bị chặn
CREATE FUNCTION pg_temp.phai_loi(p_sql text, p_ten text) RETURNS void LANGUAGE plpgsql AS $$
BEGIN
    BEGIN
        EXECUTE p_sql;
    EXCEPTION WHEN OTHERS THEN
        RAISE NOTICE 'OK  chặn đúng: % → %', p_ten, SQLERRM;
        RETURN;
    END;
    RAISE EXCEPTION 'SAI: lẽ ra phải chặn: %', p_ten;
END $$;

-- ---------- Dữ liệu mẫu ----------
INSERT INTO nhan_vien (id, ho_ten, vai_tro) VALUES
    (1, 'BS An', 'bac_si'), (2, 'BS Bình', 'bac_si'), (3, 'LT Chi', 'le_tan'), (4, 'QL Dung', 'quan_ly');

-- Ngày thứ Hai cố định để kiểm thử
INSERT INTO ca_truc (nhan_vien_id, ngay, gio_bat_dau, gio_ket_thuc) VALUES
    (1, '2026-12-07', '08:00', '14:00'),
    (2, '2026-12-07', '08:00', '20:00');

INSERT INTO danh_muc_dich_vu (id, ma, ten, theo_rang) VALUES
    (1, 'TRAM', 'Trám răng', true), (2, 'CAO', 'Cạo vôi', false), (3, 'NIENG', 'Niềng răng', false);
INSERT INTO bang_gia (dich_vu_id, don_gia, hieu_luc_tu, hieu_luc_den) VALUES
    (1, 300000, '2026-01-01', '2026-12-01'),
    (1, 350000, '2026-12-01', NULL),
    (2, 200000, '2026-01-01', NULL);

INSERT INTO mat_hang (id, ma, ten, loai, don_vi_tinh, nguong_canh_bao, gia_ban) VALUES
    (1, 'COMP', 'Composite', 'vat_tu', 'gói', 5, NULL),
    (2, 'AMOX', 'Amoxicillin 500mg', 'thuoc', 'viên', 10, 2000);
INSERT INTO dinh_muc_vat_tu VALUES (1, 1, 1);
INSERT INTO giao_dich_kho (mat_hang_id, loai, so_luong) VALUES (1, 'nhap', 6), (2, 'nhap', 30);

-- QĐ-02: hai chị em chung số của mẹ
INSERT INTO benh_nhan (id, ho_ten, nam_sinh, so_dien_thoai, nguoi_giam_ho_ten, quan_he_giam_ho) VALUES
    (1, 'Nguyễn Thị Lan', 2015, '0901234567', 'Trần Thị Mai', 'mẹ'),
    (2, 'Nguyễn Văn Nam', 2018, '0901234567', 'Trần Thị Mai', 'mẹ');
DO $$ BEGIN
    ASSERT (SELECT count(*) FROM benh_nhan WHERE so_dien_thoai = '0901234567') = 2;
    ASSERT (SELECT ma_benh_nhan FROM benh_nhan WHERE id = 1) = 'BN000001';
    RAISE NOTICE 'OK  QĐ-02: 2 bệnh nhân chung SĐT, mã riêng BN000001';
END $$;

-- ---------- Lịch hẹn ----------
INSERT INTO lich_hen (id, benh_nhan_id, bac_si_id, ghe_id, ngay, gio_bat_dau, dich_vu_du_kien_id, created_by)
VALUES (1, 1, 1, 1, '2026-12-07', '09:00', 1, 3);

SELECT pg_temp.phai_loi($$INSERT INTO lich_hen (benh_nhan_id, bac_si_id, ghe_id, ngay, gio_bat_dau) VALUES (2, 1, 2, '2026-12-07', '09:00')$$,
                        'trùng bác sĩ cùng khung');
SELECT pg_temp.phai_loi($$INSERT INTO lich_hen (benh_nhan_id, bac_si_id, ghe_id, ngay, gio_bat_dau) VALUES (2, 2, 1, '2026-12-07', '09:00')$$,
                        'trùng ghế cùng khung');
SELECT pg_temp.phai_loi($$INSERT INTO lich_hen (benh_nhan_id, bac_si_id, ghe_id, ngay, gio_bat_dau) VALUES (2, 1, 2, '2026-12-07', '15:00')$$,
                        'ngoài ca trực bác sĩ');
SELECT pg_temp.phai_loi($$INSERT INTO lich_hen (benh_nhan_id, bac_si_id, ghe_id, ngay, gio_bat_dau) VALUES (2, 2, 2, '2026-12-07', '20:00')$$,
                        'ngoài giờ mở cửa');
SELECT pg_temp.phai_loi($$INSERT INTO lich_hen (benh_nhan_id, bac_si_id, ghe_id, ngay, gio_bat_dau) VALUES (2, 2, 2, '2026-12-07', '10:15')$$,
                        'không đúng khung 30 phút');
SELECT pg_temp.phai_loi($$INSERT INTO lich_hen (benh_nhan_id, bac_si_id, ghe_id, ngay, gio_bat_dau) VALUES (2, 3, 2, '2026-12-07', '10:00')$$,
                        'lễ tân không phải bác sĩ');
SELECT pg_temp.phai_loi($$UPDATE lich_hen SET trang_thai = 'da_huy' WHERE id = 1$$,
                        'hủy lịch thiếu lý do/ai hủy');

-- Hủy đúng cách → khung được giải phóng
INSERT INTO lich_hen (id, benh_nhan_id, bac_si_id, ghe_id, ngay, gio_bat_dau, dich_vu_du_kien_id)
VALUES (2, 2, 2, 2, '2026-12-07', '10:00', 2);
UPDATE lich_hen SET trang_thai = 'da_huy', huy_luc = now(), ben_huy = 'benh_nhan',
                    nguoi_ghi_nhan_huy_id = 3, ly_do_huy_id = 1
 WHERE id = 2;
INSERT INTO lich_hen (id, benh_nhan_id, bac_si_id, ghe_id, ngay, gio_bat_dau)
VALUES (3, 2, 2, 2, '2026-12-07', '10:00');
DO $$ BEGIN
    ASSERT (SELECT sum(so_lan_huy) FROM v_bc_r4_huy_lich) = 1;
    RAISE NOTICE 'OK  hủy có lý do → đặt lại được khung, R4 đếm 1 lần hủy';
END $$;

-- ---------- Khám: phiếu điều trị, 2 bác sĩ (QĐ-01), răng FDI, thuốc, vật tư ----------
INSERT INTO phieu_dieu_tri (id, lich_hen_id, thoi_gian_kham, created_by)
VALUES (1, 1, '2026-12-07 09:00+07', 1);

SELECT pg_temp.phai_loi($$INSERT INTO chi_tiet_dieu_tri (phieu_id, dich_vu_id, so_rang, bac_si_thuc_hien_id) VALUES (1, 1, 19, 1)$$,
                        'số răng sai FDI (19)');
SELECT pg_temp.phai_loi($$INSERT INTO chi_tiet_dieu_tri (phieu_id, dich_vu_id, pham_vi, bac_si_thuc_hien_id) VALUES (1, 1, 'rang', 1)$$,
                        'làm theo răng mà không ghi số răng');

INSERT INTO chi_tiet_dieu_tri (phieu_id, dich_vu_id, so_rang, bac_si_thuc_hien_id) VALUES
    (1, 1, 36, 1),
    (1, 1, 46, 2);                                   -- BS Bình cùng làm
INSERT INTO chi_tiet_dieu_tri (phieu_id, dich_vu_id, pham_vi, bac_si_thuc_hien_id)
VALUES (1, 2, 'toan_ham', 1);
INSERT INTO don_thuoc (phieu_id, mat_hang_id, lieu_dung, so_luong)
VALUES (1, 2, 'Uống 1 viên x 3 lần/ngày sau ăn', 21);

DO $$ BEGIN
    ASSERT (SELECT trang_thai FROM lich_hen WHERE id = 1) = 'da_kham';
    ASSERT (SELECT count(*) FROM phieu_dieu_tri_bac_si WHERE phieu_id = 1) = 2;
    ASSERT (SELECT ton_kho FROM v_ton_kho WHERE mat_hang_id = 1) = 4;   -- 6 − 2 composite
    ASSERT (SELECT ton_kho FROM v_ton_kho WHERE mat_hang_id = 2) = 9;   -- 30 − 21 viên
    ASSERT (SELECT count(*) FROM canh_bao_ton_kho WHERE NOT da_xu_ly) = 2;
    RAISE NOTICE 'OK  phiếu: lịch → da_kham, 2 bác sĩ, trừ kho theo định mức, 2 cảnh báo dưới ngưỡng';
END $$;

-- ---------- Hoàn tất & sửa phiếu có lưu vết (QĐ-07) ----------
UPDATE phieu_dieu_tri SET hoan_tat_luc = now() WHERE id = 1;
SAVEPOINT sp_sua;
-- Mô phỏng transaction mới: đẩy updated_at về quá khứ để kiểm tra khóa
UPDATE phieu_dieu_tri SET hoan_tat_luc = hoan_tat_luc WHERE false;
DO $$ BEGIN
    PERFORM set_config('session_replication_role', 'replica', true);   -- tắt trigger để giả lập
    UPDATE phieu_dieu_tri SET updated_at = now() - interval '1 day' WHERE id = 1;
    PERFORM set_config('session_replication_role', 'origin', true);
END $$;
SELECT pg_temp.phai_loi($$UPDATE don_thuoc SET so_luong = 15 WHERE phieu_id = 1$$,
                        'sửa bảng con của phiếu đã hoàn tất mà không mở sửa');
SELECT pg_temp.phai_loi($$UPDATE phieu_dieu_tri SET chan_doan = 'x', updated_by = 1 WHERE id = 1$$,
                        'sửa phiếu đã hoàn tất thiếu lý do');
UPDATE phieu_dieu_tri SET updated_by = 1, ly_do_sua = 'Giảm số thuốc' WHERE id = 1;
UPDATE don_thuoc SET so_luong = 15 WHERE phieu_id = 1;
DO $$ BEGIN
    ASSERT (SELECT phien_ban FROM phieu_dieu_tri WHERE id = 1) = 2;
    ASSERT (SELECT count(*) FROM lich_su_phieu_dieu_tri WHERE phieu_id = 1) = 1;
    ASSERT (SELECT (du_lieu->'don_thuoc'->0->>'so_luong')::numeric FROM lich_su_phieu_dieu_tri WHERE phieu_id = 1) = 21;
    ASSERT (SELECT ton_kho FROM v_ton_kho WHERE mat_hang_id = 2) = 15;  -- hoàn 21, xuất 15
    RAISE NOTICE 'OK  sửa phiếu: phiên bản 2, lưu ảnh chụp cũ (21 viên), kho điều chỉnh còn 15';
END $$;

-- ---------- Hóa đơn: giá snapshot, giảm ở tổng, thu nhiều lần ----------
SELECT fn_lap_hoa_don(1, 3) AS hoa_don_id \gset
DO $$ BEGIN
    -- giá ngày 07/12 = 350.000 (bảng giá mới), 2 trám + 1 cạo vôi + 15 viên thuốc
    ASSERT (SELECT tong_tien FROM v_hoa_don_tong_hop WHERE id = 1) = 350000*2 + 200000 + 2000*15;
    RAISE NOTICE 'OK  hóa đơn: lấy giá hiệu lực ngày khám, tổng 930.000';
END $$;

-- Đổi bảng giá sau khi lập → hóa đơn không đổi (QĐ-04)
UPDATE bang_gia SET hieu_luc_den = '2026-12-10' WHERE dich_vu_id = 1 AND hieu_luc_den IS NULL;
INSERT INTO bang_gia (dich_vu_id, don_gia, hieu_luc_tu) VALUES (1, 400000, '2026-12-10');
DO $$ BEGIN
    ASSERT (SELECT tong_tien FROM v_hoa_don_tong_hop WHERE id = 1) = 930000;
    RAISE NOTICE 'OK  đổi bảng giá sau khi lập: hóa đơn giữ nguyên 930.000';
END $$;
SELECT pg_temp.phai_loi($$INSERT INTO bang_gia (dich_vu_id, don_gia, hieu_luc_tu) VALUES (1, 1, '2026-12-15')$$,
                        'bảng giá chồng khoảng hiệu lực');

-- QĐ-03: giảm 100.000 ở tổng → phân bổ xuống dòng
SELECT fn_giam_gia_tong(1, 100000, 'Khách quen', 4);
DO $$ BEGIN
    ASSERT (SELECT sum(giam_gia) FROM chi_tiet_hoa_don WHERE hoa_don_id = 1) = 100000;
    ASSERT (SELECT tong_tien FROM v_hoa_don_tong_hop WHERE id = 1) = 830000;
    ASSERT (SELECT sum(doanh_thu) FROM v_bc_r1_doanh_thu_bac_si) = 830000;
    RAISE NOTICE 'OK  QĐ-03: giảm tổng 100.000 phân bổ xuống dòng; R1 cộng các bác sĩ = 830.000';
END $$;
SELECT bac_si, doanh_thu FROM v_bc_r1_doanh_thu_bac_si ORDER BY bac_si;

-- Thu 2 lần, hai hình thức; không cho thu quá
INSERT INTO thanh_toan (hoa_don_id, so_tien, hinh_thuc, nguoi_thu_id, thu_luc) VALUES
    (1, 500000, 'tien_mat',     3, '2026-12-07 10:00+07'),
    (1, 200000, 'chuyen_khoan', 3, '2026-12-07 10:01+07');
SELECT pg_temp.phai_loi($$INSERT INTO thanh_toan (hoa_don_id, so_tien, hinh_thuc, nguoi_thu_id) VALUES (1, 200000, 'tien_mat', 3)$$,
                        'thu vượt số còn nợ');
DO $$ BEGIN
    ASSERT (SELECT con_no FROM v_hoa_don_tong_hop WHERE id = 1) = 130000;
    ASSERT (SELECT tong_con_no FROM v_bc_r5_cong_no_benh_nhan WHERE benh_nhan_id = 1) = 130000;
    RAISE NOTICE 'OK  thu 2 lần, còn nợ 130.000 (R5)';
END $$;

-- Đối soát cuối ngày
SELECT pg_temp.phai_loi($$INSERT INTO doi_soat_cuoi_ngay (ngay, tien_mat_he_thong, tien_mat_dem, nhan_vien_id)
                          VALUES ('2026-12-07', 0, 490000, 3)$$, 'G6 két lệch không ghi chú');
INSERT INTO doi_soat_cuoi_ngay (ngay, tien_mat_he_thong, tien_mat_dem, nhan_vien_id, ghi_chu)
VALUES ('2026-12-07', 0, 490000, 3, 'Thối nhầm cho khách');
DO $$ BEGIN
    ASSERT (SELECT tien_mat_he_thong FROM doi_soat_cuoi_ngay WHERE ngay = '2026-12-07') = 500000;
    ASSERT (SELECT chenh_lech FROM doi_soat_cuoi_ngay WHERE ngay = '2026-12-07') = -10000;
    RAISE NOTICE 'OK  đối soát: hệ thống 500.000 tiền mặt, két 490.000 → lệch −10.000';
END $$;

-- ---------- Liệu trình (GĐ-10) ----------
INSERT INTO lieu_trinh (id, benh_nhan_id, dich_vu_id, bac_si_phu_trach_id, ten, tong_gia, so_buoi_du_kien)
VALUES (1, 2, 3, 2, 'Niềng răng mắc cài', 30000000, 24);
INSERT INTO phieu_dieu_tri (id, lich_hen_id, thoi_gian_kham) VALUES (2, 3, '2026-12-07 10:00+07');
INSERT INTO chi_tiet_dieu_tri (phieu_id, dich_vu_id, pham_vi, bac_si_thuc_hien_id, lieu_trinh_id)
VALUES (2, 3, 'toan_ham', 2, 1);
SELECT fn_lap_hoa_don_lieu_trinh(1, 3);
INSERT INTO thanh_toan (hoa_don_id, so_tien, hinh_thuc, nguoi_thu_id) VALUES (2, 10000000, 'chuyen_khoan', 3);
DO $$ BEGIN
    ASSERT (SELECT buoi_thu FROM chi_tiet_dieu_tri WHERE phieu_id = 2) = 1;
    ASSERT (SELECT so_buoi_con_lai FROM v_bc_r6_lieu_trinh_dang_do WHERE lieu_trinh_id = 1) = 23;
    ASSERT (SELECT con_no FROM v_bc_r6_lieu_trinh_dang_do WHERE lieu_trinh_id = 1) = 20000000;
    RAISE NOTICE 'OK  liệu trình: buổi 1 tự đánh số, còn 23 buổi, còn nợ 20 triệu (R6)';
END $$;

-- ---------- Báo cáo còn lại ----------
DO $$ BEGIN
    ASSERT (SELECT count(*) FROM v_bc_r7_sap_het) = 1;   -- composite 4 ≤ 5; thuốc đã lên 15 > 10
    ASSERT (SELECT count(*) FROM fn_bc_r2_khung_trong('2026-12-07', '2026-12-07')) = 24 * 3;
    ASSERT (SELECT sum(so_khung_da_dat) FROM fn_bc_r2_khung_trong('2026-12-07', '2026-12-07')) = 2;
    ASSERT (SELECT doanh_thu FROM v_bc_r8_doanh_thu_thang WHERE thang = date_trunc('month', now())::date)
           IS NOT NULL;
    RAISE NOTICE 'OK  R2 (72 khung, 2 đã đặt), R7 (composite sắp hết), R8 chạy được';
END $$;

-- Sổ kho chỉ ghi thêm
SELECT pg_temp.phai_loi($$DELETE FROM giao_dich_kho$$, 'xóa sổ kho');

-- =====================================================================
-- Các lỗ hổng đã vá trong 05_sua_loi_rang_buoc.sql
-- =====================================================================
-- L1: khôi phục lịch đã hủy phải kiểm tra lại ca trực
INSERT INTO lich_hen (id, benh_nhan_id, bac_si_id, ghe_id, ngay, gio_bat_dau)
VALUES (4, 1, 1, 3, '2026-12-07', '11:00');
UPDATE lich_hen SET trang_thai = 'da_huy', huy_luc = now(), ben_huy = 'benh_nhan',
                    nguoi_ghi_nhan_huy_id = 3, ly_do_huy_id = 1 WHERE id = 4;
SELECT pg_temp.phai_loi($q$ DO $x$ BEGIN
    DELETE FROM ca_truc WHERE nhan_vien_id = 1;
    UPDATE lich_hen SET trang_thai = 'da_dat', huy_luc = NULL, ben_huy = NULL,
                        nguoi_ghi_nhan_huy_id = NULL, ly_do_huy_id = NULL WHERE id = 4;
END $x$ $q$, 'L1 khôi phục lịch hủy khi bác sĩ không còn ca trực');
UPDATE lich_hen SET trang_thai = 'da_dat', huy_luc = NULL, ben_huy = NULL,
                    nguoi_ghi_nhan_huy_id = NULL, ly_do_huy_id = NULL WHERE id = 4;
DO $$ BEGIN RAISE NOTICE 'OK  L1 khôi phục lịch hủy hợp lệ thì được'; END $$;

-- L2: phiếu đã hoàn tất — giả lập "transaction sau" rồi thêm bác sĩ
DO $$ BEGIN
    PERFORM set_config('session_replication_role', 'replica', true);
    UPDATE phieu_dieu_tri SET updated_at = now() - interval '1 day' WHERE id = 1;
    PERFORM set_config('session_replication_role', 'origin', true);
END $$;
SELECT pg_temp.phai_loi($$INSERT INTO phieu_dieu_tri_bac_si VALUES (1, 4, 'cung_lam')$$,
                        'L2 thêm bác sĩ vào phiếu đã hoàn tất không lưu vết');

-- L3: thông báo rõ khi lịch hẹn không tồn tại
DO $$ BEGIN
    INSERT INTO phieu_dieu_tri (lich_hen_id) VALUES (999999);
    RAISE EXCEPTION 'SAI: lẽ ra phải chặn';
EXCEPTION WHEN raise_exception THEN
    ASSERT SQLERRM LIKE 'Không có lịch hẹn%', SQLERRM;
    RAISE NOTICE 'OK  L3 thông báo: %', SQLERRM;
END $$;

-- L4: dòng hóa đơn đã thu tiền
SELECT pg_temp.phai_loi($$UPDATE chi_tiet_hoa_don SET don_gia = 1 WHERE hoa_don_id = 1$$,
                        'L4 sửa đơn giá dòng hóa đơn');
SELECT pg_temp.phai_loi($$UPDATE chi_tiet_hoa_don SET giam_gia = 0 WHERE hoa_don_id = 1$$,
                        'L4 đổi giảm giá khi hóa đơn đã thu tiền');
SELECT pg_temp.phai_loi($$DELETE FROM chi_tiet_hoa_don WHERE hoa_don_id = 1$$,
                        'L4 xóa dòng hóa đơn đã thu tiền');

-- L5: hủy hóa đơn đã thu tiền
SELECT pg_temp.phai_loi($$UPDATE hoa_don SET trang_thai = 'da_huy', ly_do_huy = 'x' WHERE id = 1$$,
                        'L5 hủy hóa đơn đã thu tiền');

-- L6: khoản thu
SELECT pg_temp.phai_loi($$UPDATE thanh_toan SET so_tien = 1 WHERE hoa_don_id = 1$$,
                        'L6 sửa số tiền đã thu');
SELECT pg_temp.phai_loi($$DELETE FROM thanh_toan WHERE hoa_don_id = 1$$,
                        'L6 xóa khoản thu của ngày đã đối soát');

-- L7: giảm 100% và giảm gần 100% trên hóa đơn có dòng lẻ
INSERT INTO lich_hen (id, benh_nhan_id, bac_si_id, ghe_id, ngay, gio_bat_dau) VALUES (5, 2, 2, 1, '2026-12-07', '15:00');
INSERT INTO phieu_dieu_tri (id, lich_hen_id, thoi_gian_kham) VALUES (3, 5, '2026-12-07 15:00+07');
INSERT INTO chi_tiet_dieu_tri (phieu_id, dich_vu_id, so_rang, bac_si_thuc_hien_id) VALUES (3, 1, 11, 2), (3, 1, 12, 2);
INSERT INTO chi_tiet_dieu_tri (phieu_id, dich_vu_id, pham_vi, bac_si_thuc_hien_id) VALUES (3, 2, 'toan_ham', 2);
INSERT INTO don_thuoc (phieu_id, mat_hang_id, lieu_dung, so_luong) VALUES (3, 2, 'x', 7);
SELECT fn_lap_hoa_don(3, 3) AS hd3 \gset
DO $$
DECLARE v bigint := (SELECT id FROM hoa_don WHERE phieu_dieu_tri_id = 3); t numeric; p numeric;
BEGIN
    SELECT tong_truoc_giam INTO t FROM v_hoa_don_tong_hop WHERE id = v;
    FOREACH p IN ARRAY ARRAY[t, t - 1000, t - 7000, 13000, 1000] LOOP
        PERFORM fn_giam_gia_tong(v, p, 'test', 4);
        ASSERT (SELECT sum(giam_gia) FROM chi_tiet_hoa_don WHERE hoa_don_id = v) = p, 'tổng giảm sai';
        ASSERT NOT EXISTS (SELECT 1 FROM chi_tiet_hoa_don WHERE hoa_don_id = v
                            AND (giam_gia < 0 OR thanh_tien < 0)), 'dòng âm';
    END LOOP;
    RAISE NOTICE 'OK  L7 phân bổ giảm giá: 100%%, gần 100%%, số lẻ — không dòng nào âm (tổng %)', t;
END $$;

-- =====================================================================
-- Giai đoạn 2 (06_giai_doan_2.sql)
-- =====================================================================
-- G1: nhắc lịch. Lịch 1 (07/12 09:00, BN 1) đang 'da_dat'?
DO $$
DECLARE v_lh bigint; v_sms integer;
BEGIN
    INSERT INTO lich_hen (benh_nhan_id, bac_si_id, ghe_id, ngay, gio_bat_dau) VALUES (2, 2, 3, '2026-12-07', '17:00')
    RETURNING id INTO v_lh;
    PERFORM fn_ghi_nhac_lich(v_lh, 3, 'khong_nghe_may');
    PERFORM fn_ghi_nhac_lich(v_lh, 3, 'khong_nghe_may', 'gọi lần 2');
    SELECT count(*) INTO v_sms FROM tin_nhan_sms WHERE lich_hen_id = v_lh;
    ASSERT v_sms = 1, 'gọi lại không nghe máy lần 2 không được nhắn lặp';
    ASSERT (SELECT trang_thai FROM tin_nhan_sms WHERE lich_hen_id = v_lh) = 'cho_gui';
    ASSERT (SELECT noi_dung FROM tin_nhan_sms WHERE lich_hen_id = v_lh) LIKE 'Nha khoa AZ nhac lich hen cua Nguyen Van Nam luc 17:00 ngay 07/12/2026 voi BS BS Binh.%';
    PERFORM fn_ghi_nhac_lich(v_lh, 3, 'da_xac_nhan');
    ASSERT (SELECT trang_thai FROM lich_hen WHERE id = v_lh) = 'da_xac_nhan';
    ASSERT (SELECT count(*) FROM nhac_lich WHERE lich_hen_id = v_lh) = 3;
    RAISE NOTICE 'OK  G1 nhắc lịch: không nghe máy → 1 SMS chờ gửi (không dấu); xác nhận → lịch "Đã xác nhận"';
END $$;
SELECT pg_temp.phai_loi($$SELECT fn_ghi_nhac_lich(2, 3, 'da_xac_nhan')$$, 'G1 nhắc lịch đã hủy');

-- G2: đặt giá. Dịch vụ 2 (cạo vôi) đang 200.000 từ 01/01/2026, không hạn.
DO $$
DECLARE v_moi bigint; v_tu date := current_date + 10;
BEGIN
    v_moi := fn_dat_gia(2, 250000, v_tu, 4, 'Tăng giá');
    ASSERT fn_gia_dich_vu(2, v_tu - 1) = 200000 AND fn_gia_dich_vu(2, v_tu) = 250000, 'giá trước/sau ngày đổi';
    ASSERT (SELECT hieu_luc_den FROM bang_gia WHERE dich_vu_id = 2 AND hieu_luc_tu = '2026-01-01') = v_tu;
    PERFORM fn_dat_gia(2, 260000, v_tu, 4);   -- cùng ngày → sửa giá hẹn
    ASSERT fn_gia_dich_vu(2, v_tu) = 260000 AND (SELECT count(*) FROM bang_gia WHERE dich_vu_id = 2) = 2;
    PERFORM fn_xoa_gia_hen(v_moi);
    ASSERT fn_gia_dich_vu(2, v_tu + 100) = 200000, 'xóa giá hẹn → mở lại giá cũ';
    ASSERT (SELECT hieu_luc_den FROM bang_gia WHERE dich_vu_id = 2) IS NULL;
    RAISE NOTICE 'OK  G2 đặt giá: đóng/mở khoảng hiệu lực, sửa giá hẹn cùng ngày, xóa giá hẹn';
END $$;
SELECT pg_temp.phai_loi($$SELECT fn_dat_gia(2, 1, current_date - 1, 4)$$, 'G2 đặt giá cho ngày đã qua');
SELECT pg_temp.phai_loi($$SELECT fn_xoa_gia_hen((SELECT id FROM bang_gia WHERE dich_vu_id = 2))$$, 'G2 xóa giá đã áp dụng');

-- G3: ca trực của BS An 07/12 08:00–14:00 đang có lịch 11:00
SELECT pg_temp.phai_loi($$DELETE FROM ca_truc WHERE nhan_vien_id = 1 AND ngay = '2026-12-07'$$, 'G3 xóa ca đang có lịch');
SELECT pg_temp.phai_loi($$UPDATE ca_truc SET gio_ket_thuc = '11:00' WHERE nhan_vien_id = 1 AND ngay = '2026-12-07'$$,
                        'G3 thu hẹp ca bỏ rơi lịch 11:00');
DO $$ BEGIN
    UPDATE ca_truc SET gio_bat_dau = '10:00', gio_ket_thuc = '12:00' WHERE nhan_vien_id = 1 AND ngay = '2026-12-07';
    INSERT INTO ca_truc (nhan_vien_id, ngay, gio_bat_dau, gio_ket_thuc) VALUES (1, '2026-12-08', '08:00', '12:00');
    DELETE FROM ca_truc WHERE nhan_vien_id = 1 AND ngay = '2026-12-08';
    RAISE NOTICE 'OK  G3 ca trực: thu hẹp không đụng lịch được; xóa ca trống được';
END $$;

-- G4: BS Bình còn lịch sắp tới; ghế 3 có lịch 17:00
SELECT pg_temp.phai_loi($$UPDATE nhan_vien SET dang_lam_viec = false WHERE id = 2$$, 'G4 ngừng bác sĩ còn lịch');
SELECT pg_temp.phai_loi($$UPDATE ghe SET dang_hoat_dong = false WHERE id = 3$$, 'G4 khóa ghế còn lịch');
DO $$ BEGIN
    INSERT INTO nhan_vien (id, ho_ten, vai_tro) VALUES (9, 'BS Rảnh', 'bac_si');
    UPDATE nhan_vien SET dang_lam_viec = false WHERE id = 9;
    RAISE NOTICE 'OK  G4 ngừng bác sĩ không còn lịch được';
END $$;

-- G5: kho. Composite (id 1) tồn hiện tại?
DO $$
DECLARE v_ton numeric := (SELECT ton_kho FROM v_ton_kho WHERE mat_hang_id = 1); v_lech numeric;
BEGIN
    v_lech := fn_kiem_ke(1, v_ton + 3, 4);
    ASSERT v_lech = 3 AND (SELECT ton_kho FROM v_ton_kho WHERE mat_hang_id = 1) = v_ton + 3;
    ASSERT fn_kiem_ke(1, v_ton + 3, 4) = 0, 'kiểm kê khớp không ghi bút toán';
    ASSERT (SELECT count(*) FROM giao_dich_kho WHERE mat_hang_id = 1 AND loai = 'dieu_chinh') = 1;
    INSERT INTO giao_dich_kho (mat_hang_id, loai, so_luong, ghi_chu) VALUES (1, 'huy_hong', -1, 'hết hạn');
    RAISE NOTICE 'OK  G5 kiểm kê: ghi chênh lệch +3, đếm lại khớp thì không ghi; hủy hỏng trong tồn';
END $$;
SELECT pg_temp.phai_loi($$INSERT INTO giao_dich_kho (mat_hang_id, loai, so_luong) VALUES (1, 'huy_hong', -1000)$$,
                        'G5 hủy hỏng vượt tồn');
SELECT pg_temp.phai_loi($$SELECT fn_kiem_ke(1, -1, 4)$$, 'G5 kiểm kê số âm');

\echo '=== TẤT CẢ KIỂM THỬ ĐẠT ==='
ROLLBACK;
