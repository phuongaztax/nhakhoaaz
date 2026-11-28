-- =====================================================================
-- 06_giai_doan_2.sql — Migration: luật nghiệp vụ cho giai đoạn 2
-- Chạy sau 05_sua_loi_rang_buoc.sql. Chạy lại nhiều lần vẫn an toàn.
--
--   G1  fn_ghi_nhac_lich   — ghi kết quả gọi nhắc lịch (UC05), xác nhận lịch,
--                            không nghe máy → xếp tin SMS chờ gửi (UC06, QĐ-12)
--   G2  fn_dat_gia         — đặt giá mới từ một ngày: đóng giá cũ, mở giá mới (UC26, QĐ-13)
--   G3  Ca trực            — không xóa/thu hẹp ca đang có lịch hẹn (UC25)
--   G4  Nhân viên, ghế     — không ngừng bác sĩ / khóa ghế khi còn lịch hẹn sắp tới (UC30)
--   G5  Kho                — hủy hỏng không vượt tồn; fn_kiem_ke ghi bút toán chênh lệch (UC27)
--   G6  Đối soát           — két lệch bắt buộc ghi chú (UC24)
-- =====================================================================

BEGIN;

-- ---------------------------------------------------------------------
-- G1. Nhắc lịch (UC05/UC06)
-- ---------------------------------------------------------------------
-- Nội dung SMS không dấu (tin có dấu tính phí gấp đôi và dễ lỗi font trên máy cũ)
CREATE OR REPLACE FUNCTION fn_noi_dung_sms_nhac_lich(p_lich_hen_id bigint) RETURNS text
LANGUAGE sql STABLE AS $$
    SELECT 'Nha khoa AZ nhac lich hen cua ' || public.unaccent(bn.ho_ten)
           || ' luc ' || to_char(lh.gio_bat_dau, 'HH24:MI')
           || ' ngay ' || to_char(lh.ngay, 'DD/MM/YYYY')
           || ' voi BS ' || public.unaccent(nv.ho_ten)
           || '. Can doi lich vui long goi lai quay le tan.'
      FROM lich_hen lh
      JOIN benh_nhan bn ON bn.id = lh.benh_nhan_id
      JOIN nhan_vien nv ON nv.id = lh.bac_si_id
     WHERE lh.id = p_lich_hen_id
$$;

CREATE OR REPLACE FUNCTION fn_ghi_nhac_lich(p_lich_hen_id bigint, p_nhan_vien_id bigint,
                                            p_ket_qua ket_qua_nhac_lich, p_ghi_chu text DEFAULT NULL)
RETURNS bigint LANGUAGE plpgsql AS $$
DECLARE
    v_lh lich_hen%ROWTYPE;
    v_id bigint;
BEGIN
    SELECT * INTO v_lh FROM lich_hen WHERE id = p_lich_hen_id FOR UPDATE;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Không tìm thấy lịch hẹn %', p_lich_hen_id;
    END IF;
    IF v_lh.trang_thai NOT IN ('da_dat', 'da_xac_nhan') THEN
        RAISE EXCEPTION 'Lịch hẹn đã ở trạng thái "%" — không cần nhắc', v_lh.trang_thai;
    END IF;

    INSERT INTO nhac_lich (lich_hen_id, nhan_vien_id, ket_qua, ghi_chu)
    VALUES (p_lich_hen_id, p_nhan_vien_id, p_ket_qua, p_ghi_chu)
    RETURNING id INTO v_id;

    IF p_ket_qua = 'da_xac_nhan' AND v_lh.trang_thai = 'da_dat' THEN
        UPDATE lich_hen SET trang_thai = 'da_xac_nhan' WHERE id = p_lich_hen_id;
    END IF;

    -- Không nghe máy → một tin nhắn cho mỗi lịch hẹn (gọi lại nhiều lần không nhắn lặp)
    IF p_ket_qua = 'khong_nghe_may' AND NOT EXISTS (
        SELECT 1 FROM tin_nhan_sms
         WHERE lich_hen_id = p_lich_hen_id AND trang_thai IN ('cho_gui', 'da_gui', 'nhan_tay')) THEN
        INSERT INTO tin_nhan_sms (lich_hen_id, nhac_lich_id, so_dien_thoai, noi_dung)
        SELECT p_lich_hen_id, v_id, bn.so_dien_thoai, fn_noi_dung_sms_nhac_lich(p_lich_hen_id)
          FROM benh_nhan bn WHERE bn.id = v_lh.benh_nhan_id;
    END IF;
    RETURN v_id;
END $$;
COMMENT ON FUNCTION fn_ghi_nhac_lich IS 'UC05: ghi kết quả gọi; đã xác nhận → lịch "Đã xác nhận"; không nghe máy → SMS chờ gửi (UC06)';

-- ---------------------------------------------------------------------
-- G2. Đặt giá mới (UC26) — không sửa giá đã áp dụng, chỉ đóng và mở khoảng mới (QĐ-04, QĐ-13)
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION fn_dat_gia(p_dich_vu_id bigint, p_don_gia numeric, p_tu date,
                                      p_nguoi bigint, p_ghi_chu text DEFAULT NULL)
RETURNS bigint LANGUAGE plpgsql AS $$
DECLARE
    v_sau  bang_gia%ROWTYPE;
    v_id   bigint;
BEGIN
    IF p_tu < current_date THEN
        RAISE EXCEPTION 'Không đặt giá cho ngày đã qua (%). Giá cũ đã được chép vào hóa đơn đã lập.',
            to_char(p_tu, 'DD/MM/YYYY');
    END IF;
    IF NOT EXISTS (SELECT 1 FROM danh_muc_dich_vu WHERE id = p_dich_vu_id) THEN
        RAISE EXCEPTION 'Không tìm thấy dịch vụ %', p_dich_vu_id;
    END IF;
    PERFORM 1 FROM bang_gia WHERE dich_vu_id = p_dich_vu_id FOR UPDATE;

    SELECT * INTO v_sau FROM bang_gia
     WHERE dich_vu_id = p_dich_vu_id AND hieu_luc_tu > p_tu
     ORDER BY hieu_luc_tu LIMIT 1;
    IF FOUND THEN
        RAISE EXCEPTION 'Dịch vụ đã có giá hẹn áp dụng từ % — xóa giá đó trước', to_char(v_sau.hieu_luc_tu, 'DD/MM/YYYY');
    END IF;

    -- Cùng ngày bắt đầu → sửa lại (chỉ xảy ra với giá chưa tới ngày hoặc vừa đặt hôm nay)
    UPDATE bang_gia SET don_gia = p_don_gia, ghi_chu = p_ghi_chu, created_by = p_nguoi, created_at = now()
     WHERE dich_vu_id = p_dich_vu_id AND hieu_luc_tu = p_tu
    RETURNING id INTO v_id;
    IF v_id IS NOT NULL THEN
        RETURN v_id;
    END IF;

    UPDATE bang_gia SET hieu_luc_den = p_tu
     WHERE dich_vu_id = p_dich_vu_id AND hieu_luc_tu < p_tu AND (hieu_luc_den IS NULL OR hieu_luc_den > p_tu);

    INSERT INTO bang_gia (dich_vu_id, don_gia, hieu_luc_tu, ghi_chu, created_by)
    VALUES (p_dich_vu_id, p_don_gia, p_tu, p_ghi_chu, p_nguoi)
    RETURNING id INTO v_id;
    RETURN v_id;
END $$;
COMMENT ON FUNCTION fn_dat_gia IS 'UC26: giá mới từ ngày p_tu (≥ hôm nay); đóng khoảng giá đang mở tại p_tu';

-- Xóa một giá CHƯA tới ngày áp dụng → mở lại khoảng giá trước đó
CREATE OR REPLACE FUNCTION fn_xoa_gia_hen(p_bang_gia_id bigint) RETURNS void
LANGUAGE plpgsql AS $$
DECLARE v bang_gia%ROWTYPE;
BEGIN
    SELECT * INTO v FROM bang_gia WHERE id = p_bang_gia_id FOR UPDATE;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Không tìm thấy giá %', p_bang_gia_id;
    END IF;
    IF v.hieu_luc_tu <= current_date THEN
        RAISE EXCEPTION 'Giá đã áp dụng từ % — không xóa được, hãy đặt giá mới', to_char(v.hieu_luc_tu, 'DD/MM/YYYY');
    END IF;
    DELETE FROM bang_gia WHERE id = p_bang_gia_id;
    UPDATE bang_gia SET hieu_luc_den = v.hieu_luc_den
     WHERE dich_vu_id = v.dich_vu_id AND hieu_luc_den = v.hieu_luc_tu;
END $$;

-- ---------------------------------------------------------------------
-- G3. Ca trực (UC25): xóa / thu hẹp / chuyển ca không được bỏ rơi lịch hẹn đang chờ
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION trg_ca_truc_giu_lich() RETURNS trigger
LANGUAGE plpgsql AS $$
DECLARE
    v_so  integer;
    v_gio time;
BEGIN
    SELECT count(*), min(lh.gio_bat_dau) INTO v_so, v_gio
      FROM lich_hen lh
     WHERE lh.bac_si_id = OLD.nhan_vien_id
       AND lh.ngay = OLD.ngay
       AND lh.trang_thai IN ('da_dat', 'da_xac_nhan', 'da_den')
       AND lh.gio_bat_dau >= OLD.gio_bat_dau
       AND lh.gio_bat_dau + interval '30 minutes' <= OLD.gio_ket_thuc
       AND (TG_OP = 'DELETE'
            OR NEW.nhan_vien_id <> OLD.nhan_vien_id
            OR NEW.ngay <> OLD.ngay
            OR lh.gio_bat_dau < NEW.gio_bat_dau
            OR lh.gio_bat_dau + interval '30 minutes' > NEW.gio_ket_thuc)
       -- Lịch vẫn nằm trong một ca khác của bác sĩ thì không sao
       AND NOT EXISTS (SELECT 1 FROM ca_truc c
                        WHERE c.id <> OLD.id AND c.nhan_vien_id = lh.bac_si_id AND c.ngay = lh.ngay
                          AND c.gio_bat_dau <= lh.gio_bat_dau
                          AND c.gio_ket_thuc >= lh.gio_bat_dau + interval '30 minutes');
    IF v_so > 0 THEN
        RAISE EXCEPTION 'Ca trực ngày % đang có % lịch hẹn (sớm nhất %) — đổi hoặc hủy lịch trước',
            to_char(OLD.ngay, 'DD/MM/YYYY'), v_so, to_char(v_gio, 'HH24:MI');
    END IF;
    RETURN CASE WHEN TG_OP = 'DELETE' THEN OLD ELSE NEW END;
END $$;

DROP TRIGGER IF EXISTS tg_ca_truc_giu_lich ON ca_truc;
CREATE TRIGGER tg_ca_truc_giu_lich
    BEFORE UPDATE OF nhan_vien_id, ngay, gio_bat_dau, gio_ket_thuc OR DELETE ON ca_truc
    FOR EACH ROW EXECUTE FUNCTION trg_ca_truc_giu_lich();

-- ---------------------------------------------------------------------
-- G4. Nhân viên / ghế (UC30)
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION trg_nhan_vien_giu_lich() RETURNS trigger
LANGUAGE plpgsql AS $$
DECLARE v_so integer;
BEGIN
    IF OLD.vai_tro = 'bac_si' AND OLD.dang_lam_viec
       AND (NOT NEW.dang_lam_viec OR NEW.vai_tro <> 'bac_si') THEN
        SELECT count(*) INTO v_so FROM lich_hen
         WHERE bac_si_id = OLD.id AND ngay >= current_date
           AND trang_thai IN ('da_dat', 'da_xac_nhan', 'da_den');
        IF v_so > 0 THEN
            RAISE EXCEPTION 'Bác sĩ % còn % lịch hẹn sắp tới — chuyển hoặc hủy lịch trước', OLD.ho_ten, v_so;
        END IF;
    END IF;
    RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS tg_nhan_vien_giu_lich ON nhan_vien;
CREATE TRIGGER tg_nhan_vien_giu_lich
    BEFORE UPDATE OF dang_lam_viec, vai_tro ON nhan_vien
    FOR EACH ROW EXECUTE FUNCTION trg_nhan_vien_giu_lich();

CREATE OR REPLACE FUNCTION trg_ghe_giu_lich() RETURNS trigger
LANGUAGE plpgsql AS $$
DECLARE v_so integer;
BEGIN
    IF OLD.dang_hoat_dong AND NOT NEW.dang_hoat_dong THEN
        SELECT count(*) INTO v_so FROM lich_hen
         WHERE ghe_id = OLD.id AND ngay >= current_date
           AND trang_thai IN ('da_dat', 'da_xac_nhan', 'da_den');
        IF v_so > 0 THEN
            RAISE EXCEPTION '% còn % lịch hẹn sắp tới — chuyển lịch sang ghế khác trước', OLD.ten, v_so;
        END IF;
    END IF;
    RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS tg_ghe_giu_lich ON ghe;
CREATE TRIGGER tg_ghe_giu_lich
    BEFORE UPDATE OF dang_hoat_dong ON ghe
    FOR EACH ROW EXECUTE FUNCTION trg_ghe_giu_lich();

-- ---------------------------------------------------------------------
-- G5. Kho (UC27)
-- ---------------------------------------------------------------------
-- Hủy hỏng / hết hạn không được làm tồn âm (xuất điều trị/thuốc vẫn cho âm: thực tế đã dùng rồi)
CREATE OR REPLACE FUNCTION trg_gdk_huy_khong_vuot_ton() RETURNS trigger
LANGUAGE plpgsql AS $$
DECLARE v_ton numeric;
BEGIN
    IF NEW.loai = 'huy_hong' THEN
        PERFORM pg_advisory_xact_lock(hashtext('kho'), NEW.mat_hang_id::int);
        SELECT COALESCE(sum(so_luong), 0) INTO v_ton FROM giao_dich_kho WHERE mat_hang_id = NEW.mat_hang_id;
        IF v_ton + NEW.so_luong < 0 THEN
            RAISE EXCEPTION 'Số lượng hủy (%) vượt tồn kho (%)', trim_scale(-NEW.so_luong), trim_scale(v_ton);
        END IF;
    END IF;
    RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS tg_gdk_huy_khong_vuot_ton ON giao_dich_kho;
CREATE TRIGGER tg_gdk_huy_khong_vuot_ton
    BEFORE INSERT ON giao_dich_kho
    FOR EACH ROW EXECUTE FUNCTION trg_gdk_huy_khong_vuot_ton();

-- Kiểm kê: nhập số đếm thực tế → ghi bút toán điều chỉnh phần chênh. Trả về chênh lệch.
CREATE OR REPLACE FUNCTION fn_kiem_ke(p_mat_hang_id bigint, p_so_dem numeric, p_nhan_vien_id bigint,
                                      p_ghi_chu text DEFAULT NULL)
RETURNS numeric LANGUAGE plpgsql AS $$
DECLARE
    v_ton numeric;
    v_lech numeric;
BEGIN
    IF p_so_dem < 0 THEN
        RAISE EXCEPTION 'Số đếm thực tế không được âm';
    END IF;
    PERFORM pg_advisory_xact_lock(hashtext('kho'), p_mat_hang_id::int);
    IF NOT EXISTS (SELECT 1 FROM mat_hang WHERE id = p_mat_hang_id) THEN
        RAISE EXCEPTION 'Không tìm thấy mặt hàng %', p_mat_hang_id;
    END IF;
    SELECT COALESCE(sum(so_luong), 0) INTO v_ton FROM giao_dich_kho WHERE mat_hang_id = p_mat_hang_id;
    v_lech := p_so_dem - v_ton;
    IF v_lech <> 0 THEN
        INSERT INTO giao_dich_kho (mat_hang_id, loai, so_luong, nhan_vien_id, ghi_chu)
        VALUES (p_mat_hang_id, 'dieu_chinh', v_lech, p_nhan_vien_id,
                COALESCE(p_ghi_chu, 'Kiểm kê: sổ ' || trim_scale(v_ton) || ', đếm ' || trim_scale(p_so_dem)));
    END IF;
    RETURN v_lech;
END $$;

-- ---------------------------------------------------------------------
-- G6. Đối soát (UC24): két lệch phải có ghi chú
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION trg_doi_soat() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
    SELECT COALESCE(sum(so_tien) FILTER (WHERE hinh_thuc = 'tien_mat'), 0),
           COALESCE(sum(so_tien) FILTER (WHERE hinh_thuc = 'chuyen_khoan'), 0)
      INTO NEW.tien_mat_he_thong, NEW.tong_chuyen_khoan
      FROM thanh_toan
     WHERE (thu_luc AT TIME ZONE 'Asia/Ho_Chi_Minh')::date = NEW.ngay;
    IF NEW.tien_mat_dem <> NEW.tien_mat_he_thong AND COALESCE(btrim(NEW.ghi_chu), '') = '' THEN
        RAISE EXCEPTION 'Két lệch % đ so với hệ thống — ghi chú lý do',
            replace(to_char(NEW.tien_mat_dem - NEW.tien_mat_he_thong, 'FMS999,999,999'), ',', '.');
    END IF;
    RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS tg_doi_soat ON doi_soat_cuoi_ngay;
CREATE TRIGGER tg_doi_soat
    BEFORE INSERT OR UPDATE OF ngay, tien_mat_dem, ghi_chu ON doi_soat_cuoi_ngay
    FOR EACH ROW EXECUTE FUNCTION trg_doi_soat();

COMMIT;
