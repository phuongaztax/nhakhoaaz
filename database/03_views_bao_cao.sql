-- =====================================================================
-- 03_views_bao_cao.sql — View tổng hợp & 8 báo cáo tháng (UC23, UC29: R1–R8)
-- =====================================================================

BEGIN;

-- ---------------------------------------------------------------------
-- Tổng hợp hóa đơn: tổng, đã thu, còn nợ (QĐ-06 — luôn tính ra, không lưu)
-- ---------------------------------------------------------------------
CREATE OR REPLACE VIEW v_hoa_don_tong_hop AS
SELECT hd.id, hd.ma_hoa_don, hd.benh_nhan_id, hd.phieu_dieu_tri_id, hd.lieu_trinh_id,
       hd.ngay_lap, hd.trang_thai,
       COALESCE(ct.tong_truoc_giam, 0)                         AS tong_truoc_giam,
       COALESCE(ct.tong_giam, 0)                               AS tong_giam,
       COALESCE(ct.tong_tien, 0)                               AS tong_tien,
       COALESCE(tt.da_thu, 0)                                  AS da_thu,
       COALESCE(ct.tong_tien, 0) - COALESCE(tt.da_thu, 0)      AS con_no
  FROM hoa_don hd
  LEFT JOIN (SELECT hoa_don_id,
                    sum(round(don_gia * so_luong)) AS tong_truoc_giam,
                    sum(giam_gia)                  AS tong_giam,
                    sum(thanh_tien)                AS tong_tien
               FROM chi_tiet_hoa_don GROUP BY hoa_don_id) ct ON ct.hoa_don_id = hd.id
  LEFT JOIN (SELECT hoa_don_id, sum(so_tien) AS da_thu
               FROM thanh_toan GROUP BY hoa_don_id) tt ON tt.hoa_don_id = hd.id;
COMMENT ON VIEW v_hoa_don_tong_hop IS 'Còn nợ = tổng phải trả − tổng đã thu (UC23)';

-- ---------------------------------------------------------------------
-- Tồn kho hiện tại
-- ---------------------------------------------------------------------
CREATE OR REPLACE VIEW v_ton_kho AS
SELECT m.id AS mat_hang_id, m.ma, m.ten, m.loai, m.don_vi_tinh, m.nguong_canh_bao,
       COALESCE(sum(g.so_luong), 0)                         AS ton_kho,
       COALESCE(sum(g.so_luong), 0) <= m.nguong_canh_bao    AS duoi_nguong
  FROM mat_hang m
  LEFT JOIN giao_dich_kho g ON g.mat_hang_id = m.id
 GROUP BY m.id;

-- ---------------------------------------------------------------------
-- R1. Tháng này mỗi bác sĩ làm ra bao nhiêu tiền (QĐ-01, QĐ-03, GĐ-16)
-- ---------------------------------------------------------------------
CREATE OR REPLACE VIEW v_bc_r1_doanh_thu_bac_si AS
SELECT date_trunc('month', hd.ngay_lap AT TIME ZONE 'Asia/Ho_Chi_Minh')::date AS thang,
       nv.id AS bac_si_id, nv.ho_ten AS bac_si,
       sum(ct.thanh_tien)  AS doanh_thu,
       count(*)            AS so_dong_dich_vu,
       count(DISTINCT hd.benh_nhan_id) AS so_benh_nhan
  FROM chi_tiet_hoa_don ct
  JOIN hoa_don hd  ON hd.id = ct.hoa_don_id AND hd.trang_thai = 'hieu_luc'
  JOIN nhan_vien nv ON nv.id = ct.bac_si_id
 GROUP BY 1, nv.id, nv.ho_ten;

-- ---------------------------------------------------------------------
-- R2. Ghế nào trống nhiều nhất, vào khung giờ nào
--     SELECT * FROM fn_bc_r2_khung_trong('2026-11-01', '2026-11-30');
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION fn_bc_r2_khung_trong(p_tu date, p_den date)
RETURNS TABLE (ghe text, khung_gio time, so_khung_mo bigint, so_khung_da_dat bigint,
               so_khung_trong bigint, ty_le_trong_pct numeric)
LANGUAGE sql STABLE AS $$
    WITH ngay AS (
        SELECT d::date AS ngay FROM generate_series(p_tu, p_den, interval '1 day') d
         WHERE NOT EXISTS (SELECT 1 FROM ngay_nghi n WHERE n.ngay = d::date)
    ), khung AS (
        SELECT n.ngay, k::time AS gio
          FROM ngay n
          JOIN gio_mo_cua g ON g.thu = extract(dow FROM n.ngay)
          CROSS JOIN LATERAL generate_series(n.ngay + g.gio_mo,
                                             n.ngay + g.gio_dong - interval '30 minutes',
                                             interval '30 minutes') k
    )
    SELECT gh.ten::text, k.gio,
           count(*)                     AS so_khung_mo,
           count(lh.id)                 AS so_khung_da_dat,
           count(*) - count(lh.id)      AS so_khung_trong,
           round(100.0 * (count(*) - count(lh.id)) / count(*), 1)
      FROM khung k
      CROSS JOIN ghe gh
      LEFT JOIN lich_hen lh ON lh.ghe_id = gh.id AND lh.ngay = k.ngay AND lh.gio_bat_dau = k.gio
                           AND lh.trang_thai NOT IN ('da_huy')
     WHERE gh.dang_hoat_dong
     GROUP BY gh.ten, k.gio
     ORDER BY so_khung_trong DESC, gh.ten, k.gio
$$;

-- ---------------------------------------------------------------------
-- R3. Bệnh nhân nào quá 6 tháng chưa quay lại (kể cả hồ sơ giấy đã số hóa)
-- ---------------------------------------------------------------------
CREATE OR REPLACE VIEW v_bc_r3_lau_chua_quay_lai AS
WITH lan_cuoi AS (
    SELECT bn.id,
           GREATEST(max((p.thoi_gian_kham AT TIME ZONE 'Asia/Ho_Chi_Minh')::date),
                    bn.ngay_kham_cuoi_ho_so_giay) AS lan_kham_cuoi
      FROM benh_nhan bn
      LEFT JOIN phieu_dieu_tri p ON p.benh_nhan_id = bn.id
     WHERE NOT bn.luu_tru
     GROUP BY bn.id
)
SELECT bn.id AS benh_nhan_id, bn.ma_benh_nhan, bn.ho_ten, bn.nam_sinh, bn.so_dien_thoai,
       lc.lan_kham_cuoi, current_date - lc.lan_kham_cuoi AS so_ngay
  FROM lan_cuoi lc
  JOIN benh_nhan bn ON bn.id = lc.id
 WHERE lc.lan_kham_cuoi < current_date - interval '6 months'
   AND NOT EXISTS (SELECT 1 FROM lich_hen lh
                    WHERE lh.benh_nhan_id = bn.id AND lh.ngay >= current_date
                      AND lh.trang_thai IN ('da_dat', 'da_xac_nhan'))
 ORDER BY lc.lan_kham_cuoi;

-- ---------------------------------------------------------------------
-- R4. Việc gì hay bị hủy lịch nhất, vì lý do gì
-- ---------------------------------------------------------------------
CREATE OR REPLACE VIEW v_bc_r4_huy_lich AS
SELECT date_trunc('month', lh.ngay)::date            AS thang,
       COALESCE(dv.ten, '(không ghi dịch vụ)')       AS dich_vu,
       ld.ten                                        AS ly_do,
       lh.ben_huy,
       count(*)                                      AS so_lan_huy
  FROM lich_hen lh
  JOIN ly_do_huy ld            ON ld.id = lh.ly_do_huy_id
  LEFT JOIN danh_muc_dich_vu dv ON dv.id = lh.dich_vu_du_kien_id
 WHERE lh.trang_thai = 'da_huy'
 GROUP BY 1, 2, 3, 4;

-- ---------------------------------------------------------------------
-- R5. Tổng số tiền khách còn nợ, chia theo từng người
-- ---------------------------------------------------------------------
CREATE OR REPLACE VIEW v_bc_r5_cong_no_benh_nhan AS
SELECT bn.id AS benh_nhan_id, bn.ma_benh_nhan, bn.ho_ten, bn.so_dien_thoai,
       count(*)          AS so_hoa_don_con_no,
       sum(h.con_no)     AS tong_con_no,
       min(h.ngay_lap)   AS no_tu_ngay
  FROM v_hoa_don_tong_hop h
  JOIN benh_nhan bn ON bn.id = h.benh_nhan_id
 WHERE h.trang_thai = 'hieu_luc' AND h.con_no > 0
 GROUP BY bn.id
 ORDER BY tong_con_no DESC;

-- ---------------------------------------------------------------------
-- R6. Liệu trình nào đang dở, còn mấy buổi nữa
-- ---------------------------------------------------------------------
CREATE OR REPLACE VIEW v_bc_r6_lieu_trinh_dang_do AS
SELECT lt.id AS lieu_trinh_id, lt.ten, bn.ma_benh_nhan, bn.ho_ten AS benh_nhan,
       nv.ho_ten AS bac_si_phu_trach, lt.ngay_bat_dau, lt.so_buoi_du_kien,
       COALESCE(b.so_buoi_da_lam, 0)                               AS so_buoi_da_lam,
       GREATEST(lt.so_buoi_du_kien - COALESCE(b.so_buoi_da_lam, 0), 0) AS so_buoi_con_lai,
       b.buoi_gan_nhat,
       h.tong_tien, h.da_thu, h.con_no
  FROM lieu_trinh lt
  JOIN benh_nhan bn ON bn.id = lt.benh_nhan_id
  JOIN nhan_vien nv ON nv.id = lt.bac_si_phu_trach_id
  LEFT JOIN (SELECT c.lieu_trinh_id, count(DISTINCT c.buoi_thu) AS so_buoi_da_lam,
                    max(p.thoi_gian_kham) AS buoi_gan_nhat
               FROM chi_tiet_dieu_tri c JOIN phieu_dieu_tri p ON p.id = c.phieu_id
              WHERE c.lieu_trinh_id IS NOT NULL
              GROUP BY c.lieu_trinh_id) b ON b.lieu_trinh_id = lt.id
  LEFT JOIN v_hoa_don_tong_hop h ON h.lieu_trinh_id = lt.id AND h.trang_thai = 'hieu_luc'
 WHERE lt.trang_thai IN ('dang_lam', 'tam_dung');

-- ---------------------------------------------------------------------
-- R7. Thuốc hay vật tư nào sắp hết
-- ---------------------------------------------------------------------
CREATE OR REPLACE VIEW v_bc_r7_sap_het AS
SELECT * FROM v_ton_kho
 WHERE duoi_nguong
 ORDER BY loai, ton_kho - nguong_canh_bao;

-- ---------------------------------------------------------------------
-- R8. Doanh thu so với tháng trước tăng/giảm bao nhiêu %
-- ---------------------------------------------------------------------
CREATE OR REPLACE VIEW v_bc_r8_doanh_thu_thang AS
WITH t AS (
    SELECT date_trunc('month', ngay_lap AT TIME ZONE 'Asia/Ho_Chi_Minh')::date AS thang,
           sum(tong_tien) AS doanh_thu,
           sum(da_thu)    AS da_thu
      FROM v_hoa_don_tong_hop
     WHERE trang_thai = 'hieu_luc'
     GROUP BY 1
)
SELECT thang, doanh_thu, da_thu,
       lag(doanh_thu) OVER (ORDER BY thang) AS doanh_thu_thang_truoc,
       round(100.0 * (doanh_thu - lag(doanh_thu) OVER (ORDER BY thang))
             / NULLIF(lag(doanh_thu) OVER (ORDER BY thang), 0), 1) AS thay_doi_pct
  FROM t
 ORDER BY thang;

COMMIT;
