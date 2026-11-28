-- =====================================================================
-- 98_kiem_tra_du_lieu.sql — Đối chiếu dữ liệu hiện có với luật nghiệp vụ
-- CHỈ ĐỌC. Mỗi dòng là một phép kiểm tra; so_loi phải bằng 0.
-- Dùng sau khi nạp dữ liệu mẫu, nhập dữ liệu thật, hoặc trước khi làm tiếp.
-- =====================================================================
WITH k(ten, so_loi) AS (
 SELECT '01 lịch ngoài ca trực bác sĩ', count(*) FROM lich_hen lh
  WHERE trang_thai <> 'da_huy' AND NOT EXISTS (SELECT 1 FROM ca_truc c WHERE c.nhan_vien_id = lh.bac_si_id
        AND c.ngay = lh.ngay AND c.gio_bat_dau <= lh.gio_bat_dau AND c.gio_ket_thuc >= lh.gio_ket_thuc)
 UNION ALL SELECT '02 lịch ngoài giờ mở cửa', count(*) FROM lich_hen lh
  JOIN gio_mo_cua g ON g.thu = extract(dow FROM lh.ngay) WHERE lh.gio_bat_dau < g.gio_mo OR lh.gio_ket_thuc > g.gio_dong
 UNION ALL SELECT '03 lịch vào ngày nghỉ', count(*) FROM lich_hen JOIN ngay_nghi USING (ngay) WHERE trang_thai <> 'da_huy'
 UNION ALL SELECT '04 đã khám nhưng không có phiếu', count(*) FROM lich_hen lh
  WHERE trang_thai = 'da_kham' AND NOT EXISTS (SELECT 1 FROM phieu_dieu_tri p WHERE p.lich_hen_id = lh.id)
 UNION ALL SELECT '05 phiếu của lịch chưa khám/hủy', count(*) FROM phieu_dieu_tri p
  JOIN lich_hen lh ON lh.id = p.lich_hen_id WHERE lh.trang_thai <> 'da_kham'
 UNION ALL SELECT '06 phiếu không có dòng dịch vụ', count(*) FROM phieu_dieu_tri p
  WHERE NOT EXISTS (SELECT 1 FROM chi_tiet_dieu_tri c WHERE c.phieu_id = p.id)
 UNION ALL SELECT '07 phiếu đã chốt có việc tính tiền mà chưa có HĐ', count(*) FROM phieu_dieu_tri p
  WHERE p.hoan_tat_luc IS NOT NULL
    AND EXISTS (SELECT 1 FROM chi_tiet_dieu_tri c WHERE c.phieu_id = p.id AND c.lieu_trinh_id IS NULL)
    AND NOT EXISTS (SELECT 1 FROM hoa_don h WHERE h.phieu_dieu_tri_id = p.id AND h.trang_thai = 'hieu_luc')
 UNION ALL SELECT '08 HĐ lập trước giờ khám', count(*) FROM hoa_don h
  JOIN phieu_dieu_tri p ON p.id = h.phieu_dieu_tri_id WHERE h.ngay_lap < p.thoi_gian_kham
 UNION ALL SELECT '09 thu tiền trước khi lập HĐ', count(*) FROM thanh_toan t
  JOIN hoa_don h ON h.id = t.hoa_don_id WHERE t.thu_luc < h.ngay_lap
 UNION ALL SELECT '10 thu tiền ở thời điểm tương lai', count(*) FROM thanh_toan WHERE thu_luc > now()
 UNION ALL SELECT '11 HĐ trả thừa (nợ âm)', count(*) FROM v_hoa_don_tong_hop WHERE con_no < 0
 UNION ALL SELECT '12 dòng HĐ giá khác bảng giá ngày khám', count(*) FROM chi_tiet_hoa_don ct
  JOIN chi_tiet_dieu_tri c ON c.id = ct.chi_tiet_dieu_tri_id JOIN phieu_dieu_tri p ON p.id = c.phieu_id
  WHERE ct.don_gia <> fn_gia_dich_vu(c.dich_vu_id, (p.thoi_gian_kham AT TIME ZONE 'Asia/Ho_Chi_Minh')::date)
 UNION ALL SELECT '13 tồn kho âm', count(*) FROM v_ton_kho WHERE ton_kho < 0
 UNION ALL SELECT '14 sổ kho lệch đơn thuốc + vật tư (đơn vị)', abs(
        COALESCE((SELECT -sum(so_luong) FROM giao_dich_kho WHERE loai IN ('xuat_thuoc', 'xuat_dieu_tri')), 0)
      - COALESCE((SELECT sum(so_luong) FROM giao_dich_kho WHERE loai = 'hoan_tra'), 0)
      - COALESCE((SELECT sum(so_luong) FROM don_thuoc), 0)
      - COALESCE((SELECT sum(so_luong) FROM vat_tu_su_dung), 0))::bigint
 UNION ALL SELECT '15 lịch tạo trước khi có hồ sơ BN', count(*) FROM lich_hen lh
  JOIN benh_nhan b ON b.id = lh.benh_nhan_id WHERE lh.created_at < b.created_at
 UNION ALL SELECT '16 lịch tạo sau giờ hẹn (không vãng lai)', count(*) FROM lich_hen
  WHERE NOT la_khach_vang_lai AND created_at > (ngay + gio_bat_dau) AT TIME ZONE 'Asia/Ho_Chi_Minh'
 UNION ALL SELECT '17 hủy sau giờ hẹn', count(*) FROM lich_hen
  WHERE huy_luc > (ngay + gio_bat_dau) AT TIME ZONE 'Asia/Ho_Chi_Minh'
 UNION ALL SELECT '18 hủy trước khi đặt', count(*) FROM lich_hen WHERE huy_luc < created_at
 UNION ALL SELECT '19 nhắc lịch trước khi đặt / sau giờ hẹn', count(*) FROM nhac_lich n
  JOIN lich_hen lh ON lh.id = n.lich_hen_id
  WHERE n.nhac_luc < lh.created_at OR n.nhac_luc > (lh.ngay + lh.gio_bat_dau) AT TIME ZONE 'Asia/Ho_Chi_Minh'
 UNION ALL SELECT '20 trẻ <15 tuổi không có giám hộ', count(*) FROM benh_nhan
  WHERE nam_sinh > extract(year FROM now()) - 15 AND nguoi_giam_ho_ten IS NULL
 UNION ALL SELECT '21 trẻ <15 làm sứ / tẩy trắng / răng khôn', count(*) FROM chi_tiet_dieu_tri c
  JOIN phieu_dieu_tri p ON p.id = c.phieu_id JOIN benh_nhan b ON b.id = p.benh_nhan_id
  JOIN danh_muc_dich_vu d ON d.id = c.dich_vu_id
  WHERE b.nam_sinh > extract(year FROM p.thoi_gian_kham) - 15 AND d.ma IN ('SU', 'TAYTRANG', 'NHOKHON')
 UNION ALL SELECT '22 người lớn (≥18) có răng sữa', count(*) FROM chi_tiet_dieu_tri c
  JOIN phieu_dieu_tri p ON p.id = c.phieu_id JOIN benh_nhan b ON b.id = p.benh_nhan_id
  WHERE b.nam_sinh <= extract(year FROM p.thoi_gian_kham) - 18 AND c.so_rang >= 51
 UNION ALL SELECT '23 BN có 2 lịch trong cùng ngày (không phải chuỗi khung)', count(*) FROM (
        SELECT benh_nhan_id, ngay FROM lich_hen WHERE trang_thai <> 'da_huy' AND lich_hen_truoc_id IS NULL
         GROUP BY 1, 2 HAVING count(*) > 1) x
 UNION ALL SELECT '24 bác sĩ cùng làm không trực lúc đó', count(*) FROM phieu_dieu_tri_bac_si pb
  JOIN phieu_dieu_tri p ON p.id = pb.phieu_id JOIN lich_hen lh ON lh.id = p.lich_hen_id
  WHERE pb.vai_tro = 'cung_lam' AND NOT EXISTS (SELECT 1 FROM ca_truc c WHERE c.nhan_vien_id = pb.bac_si_id
        AND c.ngay = lh.ngay AND c.gio_bat_dau <= lh.gio_bat_dau AND c.gio_ket_thuc > lh.gio_bat_dau)
 UNION ALL SELECT '25 người thu tiền không trực lúc thu', count(*) FROM thanh_toan t
  WHERE NOT EXISTS (SELECT 1 FROM ca_truc c WHERE c.nhan_vien_id = t.nguoi_thu_id
        AND c.ngay = (t.thu_luc AT TIME ZONE 'Asia/Ho_Chi_Minh')::date
        AND (t.thu_luc AT TIME ZONE 'Asia/Ho_Chi_Minh')::time BETWEEN c.gio_bat_dau AND c.gio_ket_thuc)
 UNION ALL SELECT '26 người lập HĐ không trực lúc lập', count(*) FROM hoa_don h
  WHERE NOT EXISTS (SELECT 1 FROM ca_truc c WHERE c.nhan_vien_id = h.nguoi_lap_id
        AND c.ngay = (h.ngay_lap AT TIME ZONE 'Asia/Ho_Chi_Minh')::date
        AND (h.ngay_lap AT TIME ZONE 'Asia/Ho_Chi_Minh')::time BETWEEN c.gio_bat_dau AND c.gio_ket_thuc)
 UNION ALL SELECT '27 đối soát: số hệ thống ≠ tổng tiền mặt ngày', count(*) FROM doi_soat_cuoi_ngay d
  WHERE d.tien_mat_he_thong <> (SELECT COALESCE(sum(so_tien), 0) FROM thanh_toan t
        WHERE t.hinh_thuc = 'tien_mat' AND (t.thu_luc AT TIME ZONE 'Asia/Ho_Chi_Minh')::date = d.ngay)
 UNION ALL SELECT '28 cảnh báo mở mà tồn đã trên ngưỡng', count(*) FROM canh_bao_ton_kho c
  JOIN v_ton_kho v USING (mat_hang_id) WHERE NOT c.da_xu_ly AND NOT v.duoi_nguong
 UNION ALL SELECT '29 mặt hàng dưới ngưỡng mà không có cảnh báo', count(*) FROM v_ton_kho v
  WHERE v.duoi_nguong AND v.nguong_canh_bao > 0
    AND NOT EXISTS (SELECT 1 FROM canh_bao_ton_kho c WHERE c.mat_hang_id = v.mat_hang_id AND NOT c.da_xu_ly)
 UNION ALL SELECT '30 liệu trình: một buổi nằm ở nhiều phiếu', count(*) FROM (
        SELECT lieu_trinh_id, buoi_thu FROM chi_tiet_dieu_tri WHERE lieu_trinh_id IS NOT NULL
         GROUP BY 1, 2 HAVING count(DISTINCT phieu_id) > 1) x
 UNION ALL SELECT '31 liệu trình làm quá số buổi dự kiến', count(*) FROM v_bc_r6_lieu_trinh_dang_do
  WHERE so_buoi_da_lam > so_buoi_du_kien
 UNION ALL SELECT '32 HĐ đã hủy nhưng có thu tiền', count(*) FROM hoa_don h
  WHERE h.trang_thai = 'da_huy' AND EXISTS (SELECT 1 FROM thanh_toan t WHERE t.hoa_don_id = h.id)
 UNION ALL SELECT '33 R1 doanh thu bác sĩ ≠ tổng hóa đơn (đồng)', abs(
        COALESCE((SELECT sum(doanh_thu) FROM v_bc_r1_doanh_thu_bac_si), 0)
      - COALESCE((SELECT sum(tong_tien) FROM v_hoa_don_tong_hop WHERE trang_thai = 'hieu_luc'), 0))::bigint
 UNION ALL SELECT '34 phiếu đã chốt sửa lại mà không có lịch sử', count(*) FROM phieu_dieu_tri p
  WHERE p.phien_ban > 1 AND (SELECT count(*) FROM lich_su_phieu_dieu_tri l WHERE l.phieu_id = p.id) <> p.phien_ban - 1
)
SELECT ten AS kiem_tra, so_loi, CASE WHEN so_loi = 0 THEN 'OK' ELSE 'LỖI' END AS ket_qua
  FROM k ORDER BY ten;
