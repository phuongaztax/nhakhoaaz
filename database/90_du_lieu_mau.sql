-- =====================================================================
-- 90_du_lieu_mau.sql — Dữ liệu mẫu (demo) cho NhaKhoaAZ
--
-- Chạy SAU 01 → 06 (schema + mọi migration), trên database chưa có nhân viên.
-- Mô phỏng phòng khám hoạt động 03/09/2026 → 12/12/2026, "hôm nay" = 28/11/2026:
--   • 7 nhân viên (4 bác sĩ, 1 bán thời gian T2-T4-T6), ca trực theo tuần
--   • 16 dịch vụ, bảng giá có đợt tăng giá 01/10/2026
--   • 18 mặt hàng thuốc/vật tư + định mức; vài mặt hàng dưới ngưỡng
--   • ~1.300 bệnh nhân: gia đình dùng chung SĐT, hồ sơ giấy đã số hóa,
--     60 bệnh nhân cũ lâu chưa quay lại (R3)
--   • Lịch hẹn ~40-50 lượt/ngày, có hủy, không đến, khách vãng lai
--   • Phiếu điều trị, đơn thuốc, hóa đơn, giảm giá, trả thiếu, đối soát
--   • 5 liệu trình niềng/implant đang dở (R6)
--   • Lịch hẹn tương lai đến 12/12/2026
-- Dữ liệu ngẫu nhiên có seed cố định → chạy lại trên DB mới cho cùng kết quả.
--
-- Tài khoản demo: mật khẩu chung "NhaKhoaAZ@2026" — ĐỔI trước khi dùng thật.
-- =====================================================================
\set ON_ERROR_STOP 1
BEGIN;

DO $$ BEGIN
    IF EXISTS (SELECT 1 FROM nhan_vien) THEN
        RAISE EXCEPTION 'Database đã có dữ liệu — chỉ chạy 90_du_lieu_mau.sql trên DB mới';
    END IF;
END $$;

CREATE EXTENSION IF NOT EXISTS pgcrypto;
SELECT setseed(0.2026);

-- ---------------------------------------------------------------------
-- Hàm tạm hỗ trợ sinh dữ liệu (mất khi đóng phiên)
-- ---------------------------------------------------------------------
CREATE FUNCTION pg_temp.ri(a int, b int) RETURNS int LANGUAGE sql AS
$$ SELECT a + floor(random() * (b - a + 1))::int $$;

CREATE FUNCTION pg_temp.chon(arr anyarray) RETURNS anyelement LANGUAGE sql AS
$$ SELECT arr[1 + floor(random() * array_length(arr, 1))::int] $$;

CREATE FUNCTION pg_temp.dv(p_ma text) RETURNS bigint LANGUAGE sql STABLE AS
$$ SELECT id FROM danh_muc_dich_vu WHERE ma = p_ma $$;

CREATE FUNCTION pg_temp.mh(p_ma text) RETURNS bigint LANGUAGE sql STABLE AS
$$ SELECT id FROM mat_hang WHERE ma = p_ma $$;

CREATE FUNCTION pg_temp.nv(p_ten text) RETURNS bigint LANGUAGE sql STABLE AS
$$ SELECT id FROM nhan_vien WHERE ho_ten = p_ten $$;

CREATE FUNCTION pg_temp.sdt() RETURNS text LANGUAGE sql AS $$
    SELECT '0' || pg_temp.chon(ARRAY['90','91','93','94','96','97','98','32','33','34','35',
                                     '36','37','38','39','70','76','77','78','79','81','83','84','85','88'])
               || lpad(floor(random() * 10000000)::text, 7, '0')
$$;

-- Lễ tân đang trực tại thời điểm p_ts; ngoài ca thì lấy người có ca gần nhất trong ngày
CREATE FUNCTION pg_temp.le_tan(p_ts timestamptz) RETURNS bigint LANGUAGE sql STABLE AS $$
    SELECT COALESCE(
        (SELECT c.nhan_vien_id
           FROM ca_truc c JOIN nhan_vien nv ON nv.id = c.nhan_vien_id AND nv.vai_tro = 'le_tan'
          WHERE c.ngay = (p_ts AT TIME ZONE 'Asia/Ho_Chi_Minh')::date
          ORDER BY CASE WHEN (p_ts AT TIME ZONE 'Asia/Ho_Chi_Minh')::time
                             BETWEEN c.gio_bat_dau AND c.gio_ket_thuc THEN 0 ELSE 1 END,
                   abs(extract(epoch FROM (p_ts AT TIME ZONE 'Asia/Ho_Chi_Minh')::time - c.gio_bat_dau))
          LIMIT 1),
        (SELECT id FROM nhan_vien WHERE ho_ten = 'Hoàng Thị Em'))
$$;

-- Lý do hủy theo trọng số; dịch vụ đắt hay bị hủy vì chi phí / đổi ý
CREATE FUNCTION pg_temp.ly_do_huy(p_dat boolean) RETURNS smallint LANGUAGE sql AS $$
    SELECT l.id FROM ly_do_huy l
      JOIN (SELECT * FROM (VALUES
                ('Chi phí', 3, true), ('Đổi ý, không muốn làm nữa', 2, true),
                ('Bận việc đột xuất', 2, true), ('Ốm / không khỏe', 1, true),
                ('Bận việc đột xuất', 5, false), ('Ốm / không khỏe', 2, false),
                ('Đổi sang ngày khác', 3, false), ('Không liên lạc được', 1, false),
                ('Khác', 1, false)) v(ten, n, dat)
             WHERE v.dat = p_dat) w ON w.ten = l.ten
      CROSS JOIN LATERAL generate_series(1, w.n)
     ORDER BY random() LIMIT 1
$$;

-- Ghi một dòng dịch vụ: tự chọn số răng FDI hợp lý
CREATE FUNCTION pg_temp.them_dong(p_phieu bigint, p_dv bigint, p_bs bigint, p_tre boolean)
RETURNS void LANGUAGE plpgsql AS $$
DECLARE
    v_ma        text;
    v_theo_rang boolean;
    v_rang      smallint;
    v_pv        pham_vi_dieu_tri;
BEGIN
    SELECT ma, theo_rang INTO v_ma, v_theo_rang FROM danh_muc_dich_vu WHERE id = p_dv;
    IF v_theo_rang THEN
        v_pv := 'rang';
        IF v_ma = 'NHOKHON' THEN
            v_rang := pg_temp.chon(ARRAY[18, 28, 38, 48]);
        ELSIF p_tre OR v_ma IN ('TRAMSUA', 'NHOSUA') THEN
            v_rang := pg_temp.ri(5, 8) * 10 + pg_temp.ri(1, 5);
        ELSE
            v_rang := pg_temp.ri(1, 4) * 10 + pg_temp.chon(ARRAY[1,2,3,4,4,5,5,6,6,6,7,7]);
        END IF;
    ELSE
        v_pv := CASE WHEN v_ma IN ('KHAM', 'XQ') THEN 'khong_theo_rang' ELSE 'toan_ham' END;
    END IF;
    INSERT INTO chi_tiet_dieu_tri (phieu_id, dich_vu_id, pham_vi, so_rang, bac_si_thuc_hien_id)
    VALUES (p_phieu, p_dv, v_pv, v_rang, p_bs);
END $$;

-- =====================================================================
-- 1. Nhân viên & tài khoản
-- =====================================================================
INSERT INTO nhan_vien (ho_ten, vai_tro, so_dien_thoai, email, chuyen_mon, la_ban_thoi_gian, ngay_vao_lam) VALUES
    ('Nguyễn Văn An',   'bac_si',  '0903111001', 'bs.an@nhakhoaaz.example',    'Nha tổng quát, phục hình', false, '2019-03-01'),
    ('Trần Thị Bình',   'bac_si',  '0903111002', 'bs.binh@nhakhoaaz.example',  'Chỉnh nha',                false, '2019-03-01'),
    ('Lê Minh Cường',   'bac_si',  '0903111003', 'bs.cuong@nhakhoaaz.example', 'Nội nha, phẫu thuật, implant', false, '2020-06-15'),
    ('Phạm Thu Dung',   'bac_si',  '0903111004', 'bs.dung@nhakhoaaz.example',  'Nha khoa trẻ em',          true,  '2023-02-01'),
    ('Hoàng Thị Em',    'le_tan',  '0903111005', 'letan.em@nhakhoaaz.example',    NULL, false, '2021-08-01'),
    ('Võ Thị Giang',    'le_tan',  '0903111006', 'letan.giang@nhakhoaaz.example', NULL, false, '2022-04-01'),
    ('Đặng Quốc Hùng',  'quan_ly', '0903111007', 'quanly.hung@nhakhoaaz.example', NULL, false, '2019-03-01');

INSERT INTO tai_khoan (nhan_vien_id, ten_dang_nhap, mat_khau_hash)
SELECT nv.id, v.u, crypt('NhaKhoaAZ@2026', gen_salt('bf', 10))
  FROM nhan_vien nv
  JOIN (VALUES ('Nguyễn Văn An', 'bs.an'), ('Trần Thị Bình', 'bs.binh'), ('Lê Minh Cường', 'bs.cuong'),
               ('Phạm Thu Dung', 'bs.dung'), ('Hoàng Thị Em', 'letan.em'), ('Võ Thị Giang', 'letan.giang'),
               ('Đặng Quốc Hùng', 'quanly.hung')) v(ten, u) ON v.ten = nv.ho_ten;

-- =====================================================================
-- 2. Ngày nghỉ & ca trực (09/2026 → 12/2026)
-- =====================================================================
INSERT INTO ngay_nghi (ngay, ly_do) VALUES
    ('2026-09-01', 'Nghỉ lễ Quốc khánh'),
    ('2026-09-02', 'Quốc khánh 2/9');

INSERT INTO ca_truc (nhan_vien_id, ngay, gio_bat_dau, gio_ket_thuc, created_by, ghi_chu)
SELECT pg_temp.nv(l.ten), d::date, l.bd::time, l.kt::time, pg_temp.nv('Đặng Quốc Hùng'), l.gc
  FROM (VALUES
        -- thứ: 0 = CN, 1 = T2 ... 6 = T7
        ('Nguyễn Văn An',  ARRAY[1,2,3,4,5,6], '08:00', '14:00', 'Ca sáng'),
        ('Nguyễn Văn An',  ARRAY[2,4],         '14:00', '20:00', 'Ca chiều'),
        ('Trần Thị Bình',  ARRAY[1,2,3,4,5,6], '14:00', '20:00', 'Ca chiều'),
        ('Trần Thị Bình',  ARRAY[3,5],         '08:00', '14:00', 'Ca sáng'),
        ('Lê Minh Cường',  ARRAY[2,4,6],       '08:00', '20:00', 'Cả ngày'),
        ('Lê Minh Cường',  ARRAY[1,3,5],       '14:00', '20:00', 'Ca chiều'),
        ('Lê Minh Cường',  ARRAY[0],           '08:00', '17:00', 'Chủ nhật'),
        ('Phạm Thu Dung',  ARRAY[1,3,5],       '08:00', '20:00', 'Bán thời gian'),
        ('Hoàng Thị Em',   ARRAY[0,1,2,3,4,5,6], '08:00', '14:00', 'Lễ tân ca sáng'),
        ('Võ Thị Giang',   ARRAY[1,2,3,4,5,6], '14:00', '20:00', 'Lễ tân ca chiều'),
        ('Võ Thị Giang',   ARRAY[0],           '14:00', '17:00', 'Lễ tân ca chiều CN'),
        ('Đặng Quốc Hùng', ARRAY[1,2,3,4,5,6], '08:00', '17:00', 'Quản lý')
       ) l(ten, thu, bd, kt, gc)
 CROSS JOIN generate_series(date '2026-09-01', date '2026-12-31', interval '1 day') d
 WHERE extract(dow FROM d)::int = ANY (l.thu)
   AND NOT EXISTS (SELECT 1 FROM ngay_nghi n WHERE n.ngay = d::date);

-- =====================================================================
-- 3. Dịch vụ & bảng giá (tăng giá một số dịch vụ từ 01/10/2026)
-- =====================================================================
INSERT INTO danh_muc_dich_vu (ma, ten, nhom, theo_rang, la_goi_lieu_trinh, so_buoi_mac_dinh, so_khung_du_kien) VALUES
    ('KHAM',     'Khám và tư vấn',                         'Tổng quát',  false, false, NULL, 1),
    ('XQ',       'Chụp X-quang toàn cảnh',                 'Chẩn đoán',  false, false, NULL, 1),
    ('CAO',      'Cạo vôi và đánh bóng',                   'Tổng quát',  false, false, NULL, 1),
    ('FLUOR',    'Bôi fluor phòng sâu răng',               'Trẻ em',     false, false, NULL, 1),
    ('TRAM',     'Trám răng composite',                    'Điều trị',   true,  false, NULL, 1),
    ('TRAMSUA',  'Trám răng sữa',                          'Trẻ em',     true,  false, NULL, 1),
    ('NHO',      'Nhổ răng thường',                        'Phẫu thuật', true,  false, NULL, 1),
    ('NHOSUA',   'Nhổ răng sữa',                           'Trẻ em',     true,  false, NULL, 1),
    ('NHOKHON',  'Nhổ răng khôn',                          'Phẫu thuật', true,  false, NULL, 2),
    ('TUY',      'Điều trị tủy răng',                      'Nội nha',    true,  false, NULL, 2),
    ('SU',       'Bọc răng sứ',                            'Phục hình',  true,  false, NULL, 2),
    ('TAYTRANG', 'Tẩy trắng răng tại phòng khám',          'Thẩm mỹ',    false, false, NULL, 2),
    ('NIENG_KL', 'Niềng răng mắc cài kim loại (trọn gói)', 'Chỉnh nha',  false, true,  24,   1),
    ('NIENG_SU', 'Niềng răng mắc cài sứ (trọn gói)',       'Chỉnh nha',  false, true,  24,   1),
    ('NIENG_TS', 'Niềng răng trong suốt (trọn gói)',       'Chỉnh nha',  false, true,  18,   1),
    ('IMPLANT',  'Cấy ghép implant (trọn gói / răng)',     'Phẫu thuật', true,  true,  4,    2);

INSERT INTO bang_gia (dich_vu_id, don_gia, hieu_luc_tu, hieu_luc_den, ghi_chu, created_by)
SELECT pg_temp.dv(g.ma), g.gia, g.tu::date, g.den::date, g.gc, pg_temp.nv('Đặng Quốc Hùng')
  FROM (VALUES
        ('KHAM',       100000, '2026-01-01', NULL,         NULL),
        ('XQ',         150000, '2026-01-01', NULL,         NULL),
        ('CAO',        250000, '2026-01-01', '2026-10-01', NULL),
        ('CAO',        300000, '2026-10-01', NULL,         'Điều chỉnh giá từ 01/10/2026'),
        ('FLUOR',      200000, '2026-01-01', NULL,         NULL),
        ('TRAM',       350000, '2026-01-01', '2026-10-01', NULL),
        ('TRAM',       400000, '2026-10-01', NULL,         'Điều chỉnh giá từ 01/10/2026'),
        ('TRAMSUA',    150000, '2026-01-01', NULL,         NULL),
        ('NHO',        300000, '2026-01-01', NULL,         NULL),
        ('NHOSUA',      50000, '2026-01-01', NULL,         NULL),
        ('NHOKHON',   1500000, '2026-01-01', NULL,         NULL),
        ('TUY',       1800000, '2026-01-01', NULL,         NULL),
        ('SU',        3500000, '2026-01-01', '2026-10-01', NULL),
        ('SU',        3800000, '2026-10-01', NULL,         'Đổi nhà cung cấp sứ'),
        ('TAYTRANG',  2500000, '2026-01-01', NULL,         NULL),
        ('NIENG_KL', 30000000, '2026-01-01', NULL,         'Giá tham khảo — chốt theo từng liệu trình'),
        ('NIENG_SU', 40000000, '2026-01-01', NULL,         'Giá tham khảo — chốt theo từng liệu trình'),
        ('NIENG_TS', 70000000, '2026-01-01', NULL,         'Giá tham khảo — chốt theo từng liệu trình'),
        ('IMPLANT',  20000000, '2026-01-01', NULL,         'Giá tham khảo / 1 răng')
       ) g(ma, gia, tu, den, gc);

-- =====================================================================
-- 4. Thuốc, vật tư, định mức
-- =====================================================================
INSERT INTO mat_hang (ma, ten, loai, don_vi_tinh, nguong_canh_bao, gia_ban) VALUES
    ('VT01', 'Composite Filtek Z350',          'vat_tu', 'tuýp',  10,  NULL),
    ('VT02', 'Găng tay y tế (hộp 100)',         'vat_tu', 'hộp',   10,  NULL),
    ('VT03', 'Khẩu trang y tế (hộp 50)',        'vat_tu', 'hộp',   10,  NULL),
    ('VT04', 'Thuốc tê Lidocaine 2%',           'vat_tu', 'ống',   50,  NULL),
    ('VT05', 'Kim tiêm nha khoa',               'vat_tu', 'cái',  100,  NULL),
    ('VT06', 'Gòn cuộn nha khoa',               'vat_tu', 'gói',   20,  NULL),
    ('VT07', 'Mũi khoan kim cương',             'vat_tu', 'cái',   15,  NULL),
    ('VT08', 'Chỉ khâu nha khoa',               'vat_tu', 'sợi',   20,  NULL),
    ('VT09', 'Trâm nội nha',                    'vat_tu', 'vỉ',    10,  NULL),
    ('VT10', 'Bao cảm biến X-quang',            'vat_tu', 'cái',  100,  NULL),
    ('VT11', 'Bột đánh bóng',                   'vat_tu', 'hũ',     5,  NULL),
    ('VT12', 'Gel tẩy trắng',                   'vat_tu', 'bộ',     3,  NULL),
    ('TH01', 'Amoxicillin 500mg',               'thuoc',  'viên', 100,  3000),
    ('TH02', 'Paracetamol 500mg',               'thuoc',  'viên', 100,  1000),
    ('TH03', 'Metronidazole 250mg',             'thuoc',  'viên', 100,  1500),
    ('TH04', 'Ibuprofen 400mg',                 'thuoc',  'viên', 100,  2000),
    ('TH05', 'Nước súc miệng Chlorhexidine 0,12%', 'thuoc', 'chai', 10, 65000),
    ('TH06', 'Gel bôi nhiệt miệng Kamistad',    'thuoc',  'tuýp',   5, 55000);

INSERT INTO dinh_muc_vat_tu (dich_vu_id, mat_hang_id, so_luong)
SELECT pg_temp.dv(d.dv), pg_temp.mh(d.mh), d.sl
  FROM (VALUES
        ('TRAM', 'VT01', 0.25), ('TRAM', 'VT04', 1), ('TRAM', 'VT05', 1), ('TRAM', 'VT07', 0.1),
        ('TRAMSUA', 'VT01', 0.15),
        ('NHO', 'VT04', 2), ('NHO', 'VT05', 2), ('NHO', 'VT06', 0.1), ('NHO', 'VT08', 1),
        ('NHOSUA', 'VT06', 0.05),
        ('NHOKHON', 'VT04', 3), ('NHOKHON', 'VT05', 3), ('NHOKHON', 'VT06', 0.2), ('NHOKHON', 'VT08', 2),
        ('TUY', 'VT04', 2), ('TUY', 'VT05', 2), ('TUY', 'VT09', 0.5),
        ('XQ', 'VT10', 1),
        ('CAO', 'VT11', 0.05),
        ('TAYTRANG', 'VT12', 1),
        ('SU', 'VT07', 0.5), ('SU', 'VT04', 1), ('SU', 'VT05', 1)
       ) d(dv, mh, sl);

-- =====================================================================
-- 5. Bệnh nhân, liệu trình, lịch hẹn, khám, hóa đơn
-- =====================================================================
CREATE TEMP TABLE tmp_pool (benh_nhan_id bigint PRIMARY KEY) ON COMMIT DROP;

DO $$
DECLARE
    c_hom_nay   constant date := date '2026-11-28';
    c_den_ngay  constant date := date '2026-12-12';
    c_tz        constant text := 'Asia/Ho_Chi_Minh';

    ho       text[] := ARRAY['Nguyễn','Trần','Lê','Phạm','Hoàng','Huỳnh','Phan','Vũ','Võ','Đặng','Bùi','Đỗ','Hồ','Ngô','Dương','Lý','Trương','Đinh','Mai','Tô'];
    dem_nam  text[] := ARRAY['Văn','Minh','Quốc','Đức','Hữu','Thanh','Gia','Hoàng','Anh','Tuấn','Công','Nhật'];
    dem_nu   text[] := ARRAY['Thị','Ngọc','Thu','Thanh','Minh','Bảo','Kim','Hồng','Mỹ','Phương','Khánh','Diệu'];
    ten_nam  text[] := ARRAY['An','Bảo','Cường','Dũng','Duy','Hải','Hiếu','Hùng','Khang','Khoa','Long','Minh','Nam','Phát','Phúc','Quân','Sơn','Tài','Thắng','Trí','Trung','Tuấn','Việt','Vinh','Huy','Lộc','Thịnh','Đạt'];
    ten_nu   text[] := ARRAY['Anh','Chi','Diệp','Dung','Giang','Hà','Hạnh','Hằng','Hoa','Hương','Lan','Linh','Mai','My','Nga','Ngân','Nhung','Oanh','Phương','Quỳnh','Thảo','Trang','Uyên','Vy','Yến','Ngọc','Trâm','Tú'];
    tien_su  text[] := ARRAY['Tăng huyết áp','Tiểu đường type 2','Hen suyễn','Bệnh tim mạch — đang dùng thuốc chống đông','Viêm gan B'];
    quan     text[] := ARRAY['Quận 1','Quận 3','Quận 5','Quận 10','Quận Bình Thạnh','Quận Phú Nhuận','Quận Gò Vấp','Quận Tân Bình','TP Thủ Đức'];

    v_ql bigint := pg_temp.nv('Đặng Quốc Hùng');
    v_lt_sang  bigint := pg_temp.nv('Hoàng Thị Em');
    v_lt_chieu bigint := pg_temp.nv('Võ Thị Giang');

    v_pool    bigint[];
    v_dv_lon  bigint[];
    v_dv_tre  bigint[];
    v_dv_dat  bigint[];
    v_dv_nho  bigint[];

    i int; k int;
    v_nam boolean; v_ho text; v_ten text; v_nam_sinh int; v_sdt text; v_me text; v_id bigint;
    v_d date; v_s time; v_mo time; v_dong time; v_g smallint;
    v_ty_le float8; v_p float8; v_r float8;
    v_qua_khu boolean; v_tre boolean;
    v_bs bigint; v_bs2 bigint; v_bn bigint; v_dv bigint; v_dv2 bigint; v_lt bigint;
    v_lh bigint; v_phieu bigint; v_hd bigint; v_tong numeric; v_tra numeric;
    v_ts timestamptz; v_tao timestamptz; v_huy timestamptz;
    v_dv_teen bigint[];
    v_ma text;
    v_ht hinh_thuc_thanh_toan;
    v_rec record; v_ltr bigint; v_ca time; v_rang smallint; v_k int; v_ngay date;
BEGIN
    -- ---------- 5.1 Bệnh nhân ----------
    -- a) Người lớn (một phần là hồ sơ giấy cũ đã số hóa, vẫn đang quay lại)
    FOR i IN 1..1100 LOOP
        v_nam := random() < 0.45;
        v_nam_sinh := pg_temp.ri(1955, 2011);
        INSERT INTO benh_nhan (ho_ten, nam_sinh, ngay_sinh, gioi_tinh, so_dien_thoai, dia_chi,
                               tien_su_benh, di_ung, so_hoa_tu_ho_so_giay, ngay_kham_cuoi_ho_so_giay,
                               created_by, created_at)
        VALUES (pg_temp.chon(ho) || ' ' || CASE WHEN v_nam THEN pg_temp.chon(dem_nam) || ' ' || pg_temp.chon(ten_nam)
                                                ELSE pg_temp.chon(dem_nu) || ' ' || pg_temp.chon(ten_nu) END,
                v_nam_sinh,
                CASE WHEN random() < 0.7 THEN make_date(v_nam_sinh, pg_temp.ri(1, 12), pg_temp.ri(1, 28)) END,
                CASE WHEN v_nam THEN 'nam' ELSE 'nu' END::gioi_tinh,
                pg_temp.sdt(),
                CASE WHEN random() < 0.6 THEN pg_temp.chon(quan) || ', TP.HCM' END,
                CASE WHEN random() < 0.08 THEN pg_temp.chon(tien_su) END,
                CASE WHEN random() < 0.04 THEN 'Dị ứng Penicillin' END,
                false, NULL, v_lt_sang,
                timestamptz '2026-07-01 09:00+07' + pg_temp.ri(0, 44) * interval '1 day')
        RETURNING id INTO v_id;
        v_pool := v_pool || v_id;
    END LOOP;
    -- 15% người lớn có hồ sơ giấy từ trước (2019–2025) và đã được số hóa khi quay lại
    UPDATE benh_nhan
       SET so_hoa_tu_ho_so_giay = true,
           ngay_kham_cuoi_ho_so_giay = date '2019-06-01' + pg_temp.ri(0, 2200)
     WHERE id = ANY (v_pool) AND random() < 0.15;

    -- b) Gia đình: mẹ + 1–2 con dưới 15 tuổi dùng chung SĐT của mẹ (QĐ-02)
    FOR i IN 1..45 LOOP
        v_sdt := pg_temp.sdt();
        v_me  := pg_temp.chon(ho) || ' ' || pg_temp.chon(dem_nu) || ' ' || pg_temp.chon(ten_nu);
        v_nam_sinh := pg_temp.ri(1980, 1994);
        INSERT INTO benh_nhan (ho_ten, nam_sinh, ngay_sinh, gioi_tinh, so_dien_thoai, dia_chi, created_by, created_at)
        VALUES (v_me, v_nam_sinh, make_date(v_nam_sinh, pg_temp.ri(1, 12), pg_temp.ri(1, 28)), 'nu', v_sdt,
                pg_temp.chon(quan) || ', TP.HCM', v_lt_sang, timestamptz '2026-07-20 10:00+07')
        RETURNING id INTO v_id;
        v_pool := v_pool || v_id;

        v_ho := pg_temp.chon(ho);   -- con theo họ bố
        FOR k IN 1..(CASE WHEN random() < 0.6 THEN 2 ELSE 1 END) LOOP
            v_nam := random() < 0.5;
            v_nam_sinh := pg_temp.ri(2012, 2021);
            INSERT INTO benh_nhan (ho_ten, nam_sinh, ngay_sinh, gioi_tinh, so_dien_thoai,
                                   nguoi_giam_ho_ten, quan_he_giam_ho, created_by, created_at)
            VALUES (v_ho || ' ' || CASE WHEN v_nam THEN pg_temp.chon(dem_nam) || ' ' || pg_temp.chon(ten_nam)
                                        ELSE pg_temp.chon(dem_nu) || ' ' || pg_temp.chon(ten_nu) END,
                    v_nam_sinh, make_date(v_nam_sinh, pg_temp.ri(1, 12), pg_temp.ri(1, 28)),
                    CASE WHEN v_nam THEN 'nam' ELSE 'nu' END::gioi_tinh,
                    v_sdt, v_me, 'mẹ', v_lt_sang, timestamptz '2026-07-20 10:00+07')
            RETURNING id INTO v_id;
            v_pool := v_pool || v_id;
        END LOOP;
    END LOOP;

    -- c) 60 hồ sơ giấy đã số hóa nhưng chưa quay lại (để báo cáo R3 có dữ liệu)
    FOR i IN 1..60 LOOP
        v_nam := random() < 0.45;
        INSERT INTO benh_nhan (ho_ten, nam_sinh, gioi_tinh, so_dien_thoai, so_hoa_tu_ho_so_giay,
                               ngay_kham_cuoi_ho_so_giay, ghi_chu, created_by, created_at)
        VALUES (pg_temp.chon(ho) || ' ' || CASE WHEN v_nam THEN pg_temp.chon(dem_nam) || ' ' || pg_temp.chon(ten_nam)
                                                ELSE pg_temp.chon(dem_nu) || ' ' || pg_temp.chon(ten_nu) END,
                pg_temp.ri(1950, 2005), CASE WHEN v_nam THEN 'nam' ELSE 'nu' END::gioi_tinh,
                pg_temp.sdt(), true, date '2024-01-01' + pg_temp.ri(0, 860),
                'Số hóa từ hồ sơ giấy', v_lt_sang,
                timestamptz '2026-09-15 15:00+07' + pg_temp.ri(0, 60) * interval '1 day');
    END LOOP;

    INSERT INTO tmp_pool SELECT unnest(v_pool);

    -- ---------- 5.2 Danh sách dịch vụ theo trọng số ----------
    SELECT array_agg(pg_temp.dv(w.ma)) INTO v_dv_lon
      FROM (VALUES ('KHAM',5),('CAO',5),('TRAM',6),('XQ',2),('NHO',2),('NHOKHON',1),('TUY',2),('SU',1),('TAYTRANG',1)) w(ma, n)
     CROSS JOIN LATERAL generate_series(1, w.n);
    SELECT array_agg(pg_temp.dv(w.ma)) INTO v_dv_teen      -- 12–14 tuổi: không sứ, tẩy trắng, răng khôn
      FROM (VALUES ('KHAM',5),('CAO',5),('TRAM',6),('XQ',2),('NHO',1),('TUY',1),('FLUOR',2)) w(ma, n)
     CROSS JOIN LATERAL generate_series(1, w.n);
    SELECT array_agg(pg_temp.dv(w.ma)) INTO v_dv_tre
      FROM (VALUES ('KHAM',3),('TRAMSUA',3),('NHOSUA',3),('FLUOR',3),('CAO',1)) w(ma, n)
     CROSS JOIN LATERAL generate_series(1, w.n);
    v_dv_dat := ARRAY[pg_temp.dv('NHOKHON'), pg_temp.dv('TUY'), pg_temp.dv('SU'), pg_temp.dv('TAYTRANG')];
    v_dv_nho := ARRAY[pg_temp.dv('NHO'), pg_temp.dv('NHOKHON'), pg_temp.dv('TUY')];

    -- ---------- 5.3 Liệu trình (xếp trước để giữ khung giờ cố định) ----------
    FOR v_rec IN
        SELECT * FROM (VALUES
            ('NIENG_KL', 'Niềng răng mắc cài kim loại 2 hàm', 'Trần Thị Bình', 32000000, 24, date '2026-09-07', 28, 'tre'),
            ('NIENG_TS', 'Niềng răng trong suốt 2 hàm',       'Trần Thị Bình', 75000000, 18, date '2026-09-10', 21, 'lon'),
            ('IMPLANT',  'Implant răng 36',                   'Lê Minh Cường', 22000000,  4, date '2026-09-15', 35, 'lon'),
            ('NIENG_SU', 'Niềng răng mắc cài sứ 2 hàm',       'Trần Thị Bình', 42000000, 24, date '2026-10-06', 28, 'lon'),
            ('IMPLANT',  'Implant răng 46 và 47',             'Lê Minh Cường', 44000000,  5, date '2026-11-03', 14, 'lon')
        ) t(ma, ten, bs, gia, so_buoi, bat_dau, chu_ky, doi_tuong)
    LOOP
        SELECT id INTO v_bn FROM benh_nhan
         WHERE id = ANY (v_pool)
           AND CASE WHEN v_rec.doi_tuong = 'tre' THEN nam_sinh BETWEEN 2012 AND 2014
                    ELSE nam_sinh BETWEEN 1978 AND 2004 END
           AND id NOT IN (SELECT benh_nhan_id FROM lieu_trinh)
         ORDER BY random() LIMIT 1;
        v_bs := pg_temp.nv(v_rec.bs);
        v_dv := pg_temp.dv(v_rec.ma);
        v_rang := CASE WHEN v_rec.ten LIKE '%46%' THEN 46 ELSE 36 END;

        INSERT INTO lieu_trinh (benh_nhan_id, dich_vu_id, bac_si_phu_trach_id, ten, tong_gia, so_buoi_du_kien,
                                ngay_bat_dau, created_by, created_at)
        VALUES (v_bn, v_dv, v_bs, v_rec.ten, v_rec.gia, v_rec.so_buoi, v_rec.bat_dau, v_bs,
                (v_rec.bat_dau + time '17:00') AT TIME ZONE c_tz)
        RETURNING id INTO v_ltr;

        -- Một hóa đơn cho cả liệu trình, đợt 1 trả 30%
        v_hd := fn_lap_hoa_don_lieu_trinh(v_ltr, pg_temp.le_tan((v_rec.bat_dau + time '18:00') AT TIME ZONE c_tz));
        UPDATE hoa_don SET ngay_lap = (v_rec.bat_dau + time '18:00') AT TIME ZONE c_tz WHERE id = v_hd;
        INSERT INTO thanh_toan (hoa_don_id, so_tien, hinh_thuc, thu_luc, nguoi_thu_id, ma_giao_dich_nh, ghi_chu)
        VALUES (v_hd, round(v_rec.gia * 0.3 / 100000) * 100000, 'chuyen_khoan',
                (v_rec.bat_dau + time '18:10') AT TIME ZONE c_tz, pg_temp.le_tan((v_rec.bat_dau + time '18:10') AT TIME ZONE c_tz),
                'FT26' || lpad(floor(random() * 1e8)::text, 8, '0'), 'Đợt 1');

        v_ngay := v_rec.bat_dau;
        v_k := 0;
        WHILE v_ngay <= c_den_ngay AND v_k < v_rec.so_buoi LOOP
            -- Lùi sang ngày bác sĩ có ca
            LOOP
                SELECT gio_bat_dau INTO v_ca FROM ca_truc
                 WHERE nhan_vien_id = v_bs AND ngay = v_ngay ORDER BY gio_bat_dau DESC LIMIT 1;
                EXIT WHEN FOUND;
                v_ngay := v_ngay + 1;
            END LOOP;
            EXIT WHEN v_ngay > c_den_ngay;
            v_s := v_ca + interval '3 hours';
            v_ts := (v_ngay + v_s) AT TIME ZONE c_tz;

            v_lh := NULL;
            FOR v_g IN SELECT id FROM ghe ORDER BY id LOOP
                BEGIN
                    INSERT INTO lich_hen (benh_nhan_id, bac_si_id, ghe_id, ngay, gio_bat_dau, dich_vu_du_kien_id,
                                          lieu_trinh_id, noi_dung, created_by, created_at)
                    VALUES (v_bn, v_bs, v_g, v_ngay, v_s, v_dv, v_ltr, v_rec.ten || ' — buổi ' || (v_k + 1),
                            pg_temp.le_tan(v_ts - interval '20 days'), v_ts - interval '20 days')
                    RETURNING id INTO v_lh;
                    EXIT;
                EXCEPTION WHEN unique_violation THEN NULL;
                END;
            END LOOP;

            IF v_lh IS NOT NULL THEN
                IF v_ngay < c_hom_nay THEN
                    UPDATE lich_hen SET trang_thai = 'da_den' WHERE id = v_lh;
                    INSERT INTO phieu_dieu_tri (lich_hen_id, thoi_gian_kham, chan_doan, ghi_chu, created_by, created_at)
                    VALUES (v_lh, v_ts + interval '2 minutes',
                            CASE WHEN v_rec.ma = 'IMPLANT' THEN 'Mất răng ' || v_rang ELSE 'Sai khớp cắn — chỉnh nha' END,
                            CASE WHEN v_rec.ma = 'IMPLANT' THEN
                                     (ARRAY['Cắm trụ implant','Kiểm tra lành thương','Lấy dấu phục hình','Gắn răng sứ trên implant','Tái khám'])[LEAST(v_k + 1, 5)]
                                 WHEN v_k = 0 THEN 'Gắn mắc cài / khay đầu tiên'
                                 ELSE 'Thay dây cung, kiểm tra lực' END,
                            v_bs, v_ts)
                    RETURNING id INTO v_phieu;
                    INSERT INTO chi_tiet_dieu_tri (phieu_id, dich_vu_id, pham_vi, so_rang, bac_si_thuc_hien_id, lieu_trinh_id)
                    VALUES (v_phieu, v_dv,
                            CASE WHEN v_rec.ma = 'IMPLANT' THEN 'rang' ELSE 'toan_ham' END::pham_vi_dieu_tri,
                            CASE WHEN v_rec.ma = 'IMPLANT' THEN v_rang END, v_bs, v_ltr);
                    UPDATE phieu_dieu_tri SET hoan_tat_luc = v_ts + interval '20 minutes' WHERE id = v_phieu;

                    -- Các đợt sau: mỗi buổi trả thêm ~10% (khách nào cũng có lúc trễ)
                    IF v_k > 0 AND random() < 0.8 THEN
                        SELECT con_no INTO v_tra FROM v_hoa_don_tong_hop WHERE id = v_hd;
                        v_tra := LEAST(v_tra, round(v_rec.gia * 0.1 / 100000) * 100000);
                        IF v_tra > 0 THEN
                            INSERT INTO thanh_toan (hoa_don_id, so_tien, hinh_thuc, thu_luc, nguoi_thu_id, ghi_chu)
                            VALUES (v_hd, v_tra,
                                    CASE WHEN random() < 0.7 THEN 'chuyen_khoan' ELSE 'tien_mat' END::hinh_thuc_thanh_toan,
                                    v_ts + interval '25 minutes', pg_temp.le_tan(v_ts + interval '25 minutes'), 'Đợt ' || (v_k + 1));
                        END IF;
                    END IF;
                ELSIF v_ngay <= c_hom_nay + 1 THEN
                    UPDATE lich_hen SET trang_thai = 'da_xac_nhan' WHERE id = v_lh;
                END IF;
                v_k := v_k + 1;
            END IF;
            v_ngay := v_ngay + v_rec.chu_ky;
        END LOOP;
    END LOOP;

    -- ---------- 5.4 Lịch hẹn & lượt khám hằng ngày ----------
    FOR v_d IN SELECT g::date FROM generate_series(date '2026-09-03', c_den_ngay, interval '1 day') g LOOP
        CONTINUE WHEN EXISTS (SELECT 1 FROM ngay_nghi WHERE ngay = v_d);
        SELECT gio_mo, gio_dong INTO v_mo, v_dong FROM gio_mo_cua WHERE thu = extract(dow FROM v_d);
        v_qua_khu := v_d < c_hom_nay;
        v_ty_le := CASE WHEN v_qua_khu THEN 0.8 WHEN v_d <= c_hom_nay + 6 THEN 0.42 ELSE 0.2 END;
        v_s := v_mo;

        WHILE v_s + interval '30 minutes' <= v_dong LOOP
            v_p := v_ty_le * CASE WHEN v_s >= time '11:30' AND v_s < time '13:30' THEN 0.5
                                  WHEN v_s >= time '17:00' THEN 1.3 ELSE 1 END;
            v_ts := (v_d + v_s) AT TIME ZONE c_tz;
            v_lt := pg_temp.le_tan(v_ts + interval '22 minutes');   -- người lập hóa đơn & thu tiền

            FOR v_g IN SELECT id FROM ghe ORDER BY id LOOP
                CONTINUE WHEN random() >= v_p;
                CONTINUE WHEN EXISTS (SELECT 1 FROM lich_hen WHERE ghe_id = v_g AND ngay = v_d
                                         AND gio_bat_dau = v_s AND trang_thai <> 'da_huy');
                SELECT c.nhan_vien_id INTO v_bs
                  FROM ca_truc c JOIN nhan_vien nv ON nv.id = c.nhan_vien_id AND nv.vai_tro = 'bac_si'
                 WHERE c.ngay = v_d AND c.gio_bat_dau <= v_s AND c.gio_ket_thuc >= v_s + interval '30 minutes'
                   AND NOT EXISTS (SELECT 1 FROM lich_hen l WHERE l.bac_si_id = c.nhan_vien_id AND l.ngay = v_d
                                      AND l.gio_bat_dau = v_s AND l.trang_thai <> 'da_huy')
                 ORDER BY random() LIMIT 1;
                CONTINUE WHEN v_bs IS NULL;

                -- Chọn bệnh nhân chưa có lịch nào trong ngày (tối đa 6 lần thử)
                v_bn := NULL;
                FOR k IN 1..6 LOOP
                    v_bn := pg_temp.chon(v_pool);
                    EXIT WHEN NOT EXISTS (SELECT 1 FROM lich_hen WHERE benh_nhan_id = v_bn AND ngay = v_d
                                                                  AND trang_thai <> 'da_huy');
                    v_bn := NULL;
                END LOOP;
                CONTINUE WHEN v_bn IS NULL;
                SELECT nam_sinh INTO v_nam_sinh FROM benh_nhan WHERE id = v_bn;
                v_tre := v_nam_sinh >= 2014;                       -- dưới 12 tuổi: dịch vụ trẻ em
                v_dv := CASE WHEN v_tre               THEN pg_temp.chon(v_dv_tre)
                             WHEN v_nam_sinh >= 2012  THEN pg_temp.chon(v_dv_teen)   -- 12–14 tuổi
                             ELSE pg_temp.chon(v_dv_lon) END;
                SELECT ma INTO v_ma FROM danh_muc_dich_vu WHERE id = v_dv;
                v_tao := LEAST(v_ts - pg_temp.ri(1, 14) * interval '1 day', timestamptz '2026-11-28 08:00+07');

                BEGIN
                    INSERT INTO lich_hen (benh_nhan_id, bac_si_id, ghe_id, ngay, gio_bat_dau, dich_vu_du_kien_id,
                                          la_khach_vang_lai, created_by, created_at)
                    VALUES (v_bn, v_bs, v_g, v_d, v_s, v_dv, false, pg_temp.le_tan(v_tao), v_tao)
                    RETURNING id INTO v_lh;
                EXCEPTION WHEN unique_violation THEN
                    CONTINUE;   -- bệnh nhân đã có lịch cùng khung
                END;

                -- ----- Lịch tương lai -----
                IF NOT v_qua_khu THEN
                    IF random() < (CASE WHEN v_dv = ANY (v_dv_dat) THEN 0.15 ELSE 0.06 END) THEN
                        -- hủy trong khoảng từ lúc đặt đến "hôm nay"
                        v_huy := v_tao + (timestamptz '2026-11-28 08:00+07' - v_tao) * random();
                        UPDATE lich_hen
                           SET trang_thai = 'da_huy', ben_huy = 'benh_nhan', nguoi_ghi_nhan_huy_id = pg_temp.le_tan(v_huy),
                               huy_luc = v_huy,
                               ly_do_huy_id = pg_temp.ly_do_huy(v_dv = ANY (v_dv_dat))
                         WHERE id = v_lh;
                    ELSIF v_d <= c_hom_nay + 1 THEN
                        UPDATE lich_hen SET trang_thai = 'da_xac_nhan' WHERE id = v_lh;
                    END IF;
                    CONTINUE;
                END IF;

                -- ----- Lịch đã qua: hủy / không đến / đã khám -----
                v_r := random();
                IF v_r < (CASE WHEN v_dv = ANY (v_dv_dat) THEN 0.18 ELSE 0.07 END) THEN
                    -- hủy trong khoảng từ lúc đặt đến 1 giờ trước giờ hẹn
                    v_huy := v_tao + (v_ts - interval '1 hour' - v_tao) * (0.2 + 0.79 * random());
                    IF random() < 0.88 THEN
                        UPDATE lich_hen
                           SET trang_thai = 'da_huy', ben_huy = 'benh_nhan', nguoi_ghi_nhan_huy_id = pg_temp.le_tan(v_huy),
                               huy_luc = v_huy,
                               ly_do_huy_id = pg_temp.ly_do_huy(v_dv = ANY (v_dv_dat))
                         WHERE id = v_lh;
                    ELSE
                        UPDATE lich_hen
                           SET trang_thai = 'da_huy', ben_huy = 'phong_kham', nguoi_ghi_nhan_huy_id = pg_temp.le_tan(v_huy),
                               huy_luc = v_huy,
                               ly_do_huy_id = (SELECT id FROM ly_do_huy WHERE ten = 'Bác sĩ vắng / phòng khám đổi lịch'),
                               ly_do_huy_ghi_chu = 'Đã gọi báo khách, hẹn lại'
                         WHERE id = v_lh;
                    END IF;
                    CONTINUE;
                ELSIF v_r < 0.11 THEN
                    UPDATE lich_hen SET trang_thai = 'khong_den' WHERE id = v_lh;
                    CONTINUE;
                END IF;

                -- 5% là khách vãng lai (không hẹn trước)
                IF random() < 0.05 THEN
                    UPDATE lich_hen SET la_khach_vang_lai = true, created_at = v_ts - interval '10 minutes',
                                        created_by = pg_temp.le_tan(v_ts - interval '10 minutes')
                     WHERE id = v_lh;
                END IF;
                UPDATE lich_hen SET trang_thai = 'da_den' WHERE id = v_lh;

                INSERT INTO phieu_dieu_tri (lich_hen_id, thoi_gian_kham, chan_doan, created_by, created_at)
                VALUES (v_lh, v_ts + interval '2 minutes',
                        CASE v_ma
                            WHEN 'KHAM'     THEN pg_temp.chon(ARRAY['Khám định kỳ, răng miệng ổn định','Ê buốt răng khi ăn lạnh','Viêm nướu nhẹ'])
                            WHEN 'XQ'       THEN 'Chụp phim kiểm tra'
                            WHEN 'CAO'      THEN pg_temp.chon(ARRAY['Vôi răng độ 1, viêm nướu nhẹ','Vôi răng độ 2','Mảng bám, chảy máu chân răng'])
                            WHEN 'FLUOR'    THEN 'Phòng ngừa sâu răng'
                            WHEN 'TRAM'     THEN pg_temp.chon(ARRAY['Sâu răng ngà','Mẻ cạnh răng','Mòn cổ răng'])
                            WHEN 'TRAMSUA'  THEN 'Sâu răng sữa'
                            WHEN 'NHO'      THEN pg_temp.chon(ARRAY['Răng lung lay độ 3','Chân răng vỡ, không bảo tồn được'])
                            WHEN 'NHOSUA'   THEN 'Răng sữa lung lay, răng vĩnh viễn đang mọc'
                            WHEN 'NHOKHON'  THEN pg_temp.chon(ARRAY['Răng khôn mọc lệch','Răng khôn mọc ngầm, viêm lợi trùm'])
                            WHEN 'TUY'      THEN pg_temp.chon(ARRAY['Viêm tủy không hồi phục','Tủy hoại tử'])
                            WHEN 'SU'       THEN 'Răng đã điều trị tủy, cần phục hình'
                            WHEN 'TAYTRANG' THEN 'Răng nhiễm màu nhẹ'
                        END,
                        v_bs, v_ts)
                RETURNING id INTO v_phieu;

                PERFORM pg_temp.them_dong(v_phieu, v_dv, v_bs, v_tre);

                -- Thêm việc thứ hai; đôi khi do bác sĩ khác cùng làm (QĐ-01)
                IF random() < 0.35 THEN
                    v_dv2 := CASE WHEN v_ma = 'TUY' THEN pg_temp.dv('XQ')
                                  WHEN v_tre       THEN pg_temp.dv('FLUOR')
                                  ELSE pg_temp.chon(ARRAY[pg_temp.dv('XQ'), pg_temp.dv('TRAM'), pg_temp.dv('CAO')]) END;
                    IF v_dv2 <> v_dv OR v_ma = 'TRAM' THEN
                        v_bs2 := v_bs;
                        IF random() < 0.10 THEN
                            SELECT c.nhan_vien_id INTO v_bs2
                              FROM ca_truc c JOIN nhan_vien nv ON nv.id = c.nhan_vien_id AND nv.vai_tro = 'bac_si'
                             WHERE c.ngay = v_d AND c.gio_bat_dau <= v_s AND c.gio_ket_thuc > v_s
                               AND c.nhan_vien_id <> v_bs
                             ORDER BY random() LIMIT 1;
                            v_bs2 := COALESCE(v_bs2, v_bs);
                        END IF;
                        PERFORM pg_temp.them_dong(v_phieu, v_dv2, v_bs2, v_tre);
                    END IF;
                END IF;

                -- Kê thuốc
                IF v_dv = ANY (v_dv_nho) AND random() < 0.75 THEN
                    INSERT INTO don_thuoc (phieu_id, mat_hang_id, lieu_dung, so_luong) VALUES
                        (v_phieu, pg_temp.mh('TH01'), 'Uống 1 viên x 3 lần/ngày sau ăn, 5–7 ngày', pg_temp.chon(ARRAY[15, 21])),
                        (v_phieu, CASE WHEN v_ma = 'NHOKHON' THEN pg_temp.mh('TH04') ELSE pg_temp.mh('TH02') END,
                                  'Uống 1 viên khi đau, cách nhau ít nhất 6 giờ', 10);
                    IF v_ma = 'TUY' AND random() < 0.5 THEN
                        INSERT INTO don_thuoc (phieu_id, mat_hang_id, lieu_dung, so_luong)
                        VALUES (v_phieu, pg_temp.mh('TH03'), 'Uống 1 viên x 2 lần/ngày sau ăn, 5 ngày', 10);
                    END IF;
                    IF random() < 0.3 THEN
                        INSERT INTO don_thuoc (phieu_id, mat_hang_id, lieu_dung, so_luong)
                        VALUES (v_phieu, pg_temp.mh('TH05'), 'Súc miệng 10 ml x 2 lần/ngày, không nuốt', 1);
                    END IF;
                ELSIF v_tre AND random() < 0.06 THEN
                    INSERT INTO don_thuoc (phieu_id, mat_hang_id, lieu_dung, so_luong)
                    VALUES (v_phieu, pg_temp.mh('TH06'), 'Bôi lên vết loét 3 lần/ngày', 1);
                END IF;

                UPDATE phieu_dieu_tri SET hoan_tat_luc = v_ts + interval '20 minutes' WHERE id = v_phieu;

                -- Hóa đơn (giá theo ngày khám), giảm giá, thu tiền
                v_hd := fn_lap_hoa_don(v_phieu, v_lt);
                UPDATE hoa_don SET ngay_lap = v_ts + interval '22 minutes' WHERE id = v_hd;
                SELECT sum(thanh_tien) INTO v_tong FROM chi_tiet_hoa_don WHERE hoa_don_id = v_hd;

                IF v_tong >= 300000 AND random() < 0.08 THEN
                    PERFORM fn_giam_gia_tong(v_hd, round(v_tong * pg_temp.chon(ARRAY[0.05, 0.1]) / 1000) * 1000,
                                             pg_temp.chon(ARRAY['Khách quen', 'Giới thiệu bạn bè', 'Ưu đãi tháng']), v_ql);
                    SELECT sum(thanh_tien) INTO v_tong FROM chi_tiet_hoa_don WHERE hoa_don_id = v_hd;
                END IF;

                v_ht := CASE WHEN random() < (CASE WHEN v_tong >= 2000000 THEN 0.25 ELSE 0.6 END)
                             THEN 'tien_mat' ELSE 'chuyen_khoan' END;
                v_r := random();
                IF v_r < 0.85 THEN
                    INSERT INTO thanh_toan (hoa_don_id, so_tien, hinh_thuc, thu_luc, nguoi_thu_id, ma_giao_dich_nh)
                    VALUES (v_hd, v_tong, v_ht, v_ts + interval '25 minutes', v_lt,
                            CASE WHEN v_ht = 'chuyen_khoan' THEN 'FT26' || lpad(floor(random() * 1e8)::text, 8, '0') END);
                ELSIF v_r < 0.96 THEN
                    -- Trả thiếu; một nửa số khách quay lại trả nốt sau 3–20 ngày
                    v_tra := round(v_tong * 0.5 / 10000) * 10000;
                    IF v_tra > 0 THEN
                        INSERT INTO thanh_toan (hoa_don_id, so_tien, hinh_thuc, thu_luc, nguoi_thu_id, ghi_chu)
                        VALUES (v_hd, v_tra, v_ht, v_ts + interval '25 minutes', v_lt, 'Khách trả trước một phần');
                    END IF;
                    IF random() < 0.5 AND v_d + 20 < c_hom_nay THEN
                        v_huy := ((v_d + pg_temp.ri(3, 20)) + time '09:00') AT TIME ZONE c_tz
                                 + pg_temp.ri(0, 14) * interval '30 minutes';   -- 9h–16h
                        INSERT INTO thanh_toan (hoa_don_id, so_tien, hinh_thuc, thu_luc, nguoi_thu_id, ma_giao_dich_nh, ghi_chu)
                        VALUES (v_hd, v_tong - v_tra, 'chuyen_khoan',
                                v_huy, pg_temp.le_tan(v_huy),
                                'FT26' || lpad(floor(random() * 1e8)::text, 8, '0'), 'Trả nốt');
                    END IF;
                END IF;   -- còn lại: chưa trả đồng nào
            END LOOP;
            v_s := v_s + interval '30 minutes';
        END LOOP;
    END LOOP;
END $$;

-- =====================================================================
-- 6. Kho: tồn đầu kỳ + nhập bổ sung giữa kỳ, sao cho tồn cuối = mục tiêu
--    (VT01, VT04, VT08, VT12, TH02, TH06 cố ý để dưới ngưỡng → báo cáo R7)
-- =====================================================================
DO $$
DECLARE
    r record;
    v_can_nhap numeric;
BEGIN
    FOR r IN
        SELECT m.id, t.muc_tieu, COALESCE(sum(g.so_luong), 0) AS ton
          FROM mat_hang m
          JOIN (VALUES ('VT01', 6), ('VT02', 24), ('VT03', 30), ('VT04', 38), ('VT05', 260), ('VT06', 45),
                       ('VT07', 22), ('VT08', 12), ('VT09', 18), ('VT10', 340), ('VT11', 9), ('VT12', 2),
                       ('TH01', 420), ('TH02', 80), ('TH03', 260), ('TH04', 190), ('TH05', 14), ('TH06', 3)
               ) t(ma, muc_tieu) ON t.ma = m.ma
          LEFT JOIN giao_dich_kho g ON g.mat_hang_id = m.id
         GROUP BY m.id, t.muc_tieu
    LOOP
        v_can_nhap := r.muc_tieu - r.ton;
        INSERT INTO giao_dich_kho (mat_hang_id, loai, so_luong, nha_cung_cap, ghi_chu, nhan_vien_id, created_at)
        VALUES (r.id, 'nhap', ceil(v_can_nhap * 0.6), 'Công ty TNHH Vật tư Nha khoa Minh Phát', 'Tồn đầu kỳ',
                pg_temp.nv('Đặng Quốc Hùng'), timestamptz '2026-09-01 09:00+07');
        INSERT INTO giao_dich_kho (mat_hang_id, loai, so_luong, nha_cung_cap, ghi_chu, nhan_vien_id, created_at)
        VALUES (r.id, 'nhap', v_can_nhap - ceil(v_can_nhap * 0.6), 'Công ty TNHH Vật tư Nha khoa Minh Phát',
                'Nhập bổ sung', pg_temp.nv('Đặng Quốc Hùng'), timestamptz '2026-10-15 10:00+07');
    END LOOP;

    -- Ghi lại thời điểm xuất kho = giờ khám (trigger ghi bằng now()); tạm tắt trigger chặn sửa sổ kho
    PERFORM set_config('session_replication_role', 'replica', true);
    UPDATE giao_dich_kho g SET created_at = p.thoi_gian_kham
      FROM don_thuoc d JOIN phieu_dieu_tri p ON p.id = d.phieu_id
     WHERE g.don_thuoc_id = d.id;
    UPDATE giao_dich_kho g SET created_at = p.thoi_gian_kham
      FROM vat_tu_su_dung v JOIN phieu_dieu_tri p ON p.id = v.phieu_id
     WHERE g.vat_tu_su_dung_id = v.id;
    PERFORM set_config('session_replication_role', 'origin', true);

    -- Cảnh báo sinh ra trong lúc mô phỏng không còn đúng → tạo lại theo tồn cuối
    DELETE FROM canh_bao_ton_kho;
    INSERT INTO canh_bao_ton_kho (mat_hang_id, ton_kho, nguong, tao_luc)
    SELECT mat_hang_id, ton_kho, nguong_canh_bao, timestamptz '2026-11-27 17:30+07'
      FROM v_ton_kho WHERE duoi_nguong AND nguong_canh_bao > 0;
END $$;

-- =====================================================================
-- 7. Nhắc lịch & SMS (gọi chiều hôm trước; không nghe máy thì nhắn)
-- =====================================================================
INSERT INTO nhac_lich (lich_hen_id, nhan_vien_id, ket_qua, ghi_chu, nhac_luc)
SELECT lh.id, pg_temp.le_tan(((lh.ngay - 1) + time '15:00') AT TIME ZONE 'Asia/Ho_Chi_Minh'),
       CASE WHEN lh.trang_thai = 'da_huy' AND lh.ben_huy = 'benh_nhan' AND r < 0.5 THEN 'xin_huy'
            WHEN r < 0.80 THEN 'da_xac_nhan'
            WHEN r < 0.96 THEN 'khong_nghe_may'
            ELSE 'xin_doi' END::ket_qua_nhac_lich,
       NULL,
       ((lh.ngay - 1) + time '15:00') AT TIME ZONE 'Asia/Ho_Chi_Minh' + (r * 120) * interval '1 minute'
  FROM (SELECT lh.*, random() AS r FROM lich_hen lh) lh
 WHERE lh.ngay <= date '2026-11-29'
   AND NOT lh.la_khach_vang_lai
   AND lh.created_at < ((lh.ngay - 1) + time '15:00') AT TIME ZONE 'Asia/Ho_Chi_Minh';

INSERT INTO tin_nhan_sms (lich_hen_id, nhac_lich_id, so_dien_thoai, noi_dung, trang_thai, ma_tham_chieu_nha_cc,
                          loi, tao_luc, gui_luc)
SELECT lh.id, nl.id, bn.so_dien_thoai,
       'Nha khoa AZ nhắc lịch hẹn của ' || bn.ho_ten || ' lúc ' || to_char(lh.gio_bat_dau, 'HH24:MI')
           || ' ngày ' || to_char(lh.ngay, 'DD/MM/YYYY') || ' với BS ' || nv.ho_ten
           || '. Cần đổi lịch vui lòng gọi lại quầy lễ tân.',
       CASE WHEN x.r < 0.95 THEN 'da_gui' ELSE 'that_bai' END::trang_thai_sms,
       CASE WHEN x.r < 0.95 THEN 'SMS' || lpad(nl.id::text, 9, '0') END,
       CASE WHEN x.r >= 0.95 THEN 'Thuê bao không liên lạc được' END,
       nl.nhac_luc + interval '1 minute',
       CASE WHEN x.r < 0.95 THEN nl.nhac_luc + interval '2 minutes' END
  FROM nhac_lich nl
  JOIN lich_hen lh  ON lh.id = nl.lich_hen_id
  JOIN benh_nhan bn ON bn.id = lh.benh_nhan_id
  JOIN nhan_vien nv ON nv.id = lh.bac_si_id
 CROSS JOIN LATERAL (SELECT random() + 0 * nl.id AS r) x
 WHERE nl.ket_qua = 'khong_nghe_may';

-- =====================================================================
-- 8. Đối soát tiền cuối ngày (thỉnh thoảng két lệch vài chục nghìn)
-- =====================================================================
INSERT INTO doi_soat_cuoi_ngay (ngay, tien_mat_he_thong, tien_mat_dem, tong_chuyen_khoan, nhan_vien_id, ghi_chu, created_at)
SELECT t.ngay, 0, t.tien_mat + t.lech, 0,
       pg_temp.le_tan(((t.ngay + g.gio_dong) - interval '5 minutes') AT TIME ZONE 'Asia/Ho_Chi_Minh'),
       CASE WHEN t.lech <> 0 THEN 'Két thiếu ' || to_char(-t.lech, 'FM999G999') || 'đ — đã báo quản lý' END,
       (t.ngay + g.gio_dong) AT TIME ZONE 'Asia/Ho_Chi_Minh'
  FROM (SELECT (thu_luc AT TIME ZONE 'Asia/Ho_Chi_Minh')::date AS ngay,
               sum(so_tien) FILTER (WHERE hinh_thuc = 'tien_mat') AS tien_mat,
               CASE WHEN random() < 0.08 THEN -10000 * pg_temp.ri(1, 5) ELSE 0 END AS lech
          FROM thanh_toan
         GROUP BY 1) t
  JOIN gio_mo_cua g ON g.thu = extract(dow FROM t.ngay)
 WHERE t.ngay < date '2026-11-28' AND t.tien_mat IS NOT NULL;

COMMIT;

-- =====================================================================
-- Tóm tắt
-- =====================================================================
SELECT 'Bệnh nhân' AS muc, count(*)::text AS so_luong FROM benh_nhan
UNION ALL SELECT 'Lịch hẹn', count(*)::text FROM lich_hen
UNION ALL SELECT '  … đã khám', count(*)::text FROM lich_hen WHERE trang_thai = 'da_kham'
UNION ALL SELECT '  … đã hủy', count(*)::text FROM lich_hen WHERE trang_thai = 'da_huy'
UNION ALL SELECT '  … không đến', count(*)::text FROM lich_hen WHERE trang_thai = 'khong_den'
UNION ALL SELECT '  … sắp tới', count(*)::text FROM lich_hen WHERE trang_thai IN ('da_dat', 'da_xac_nhan')
UNION ALL SELECT 'Lượt khám TB/ngày (đã qua)',
                 round(count(*)::numeric / count(DISTINCT ngay), 1)::text FROM lich_hen
                  WHERE ngay < date '2026-11-28' AND trang_thai <> 'da_huy'
UNION ALL SELECT 'Phiếu điều trị', count(*)::text FROM phieu_dieu_tri
UNION ALL SELECT 'Hóa đơn', count(*)::text FROM hoa_don
UNION ALL SELECT 'Liệu trình', count(*)::text FROM lieu_trinh
UNION ALL SELECT 'Khách còn nợ', count(*)::text FROM v_bc_r5_cong_no_benh_nhan
UNION ALL SELECT 'Cảnh báo tồn kho', count(*)::text FROM canh_bao_ton_kho WHERE NOT da_xu_ly;
