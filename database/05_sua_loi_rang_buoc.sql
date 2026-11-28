-- =====================================================================
-- 05_sua_loi_rang_buoc.sql — Migration: vá các lỗ hổng tìm thấy khi rà soát
-- Chạy sau 04_du_lieu_mac_dinh.sql. Chạy lại nhiều lần vẫn an toàn.
--
--   L1  Khôi phục lịch đã hủy không kiểm tra lại ca trực / giờ mở cửa
--   L2  Thêm/xóa bác sĩ của phiếu đã hoàn tất không bị lưu vết
--   L3  Lập phiếu cho lịch hẹn không tồn tại → thông báo lỗi khó hiểu
--   L4  Sửa dòng hóa đơn (giá, số lượng, giảm giá) sau khi đã thu tiền → nợ âm
--   L5  Hủy hóa đơn đã thu tiền → tiền đã thu bị "treo"
--   L6  Sửa số tiền / hình thức của khoản đã thu; xóa khoản thu đã đối soát
--   L7  fn_giam_gia_tong có thể dồn phần lẻ vượt giá trị dòng lớn nhất
-- =====================================================================

BEGIN;

-- ---------------------------------------------------------------------
-- L1. Lịch hẹn: kiểm tra lại khi đổi bác sĩ/ghế/ngày/giờ HOẶC khôi phục lịch đã hủy
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION trg_kiem_tra_lich_hen() RETURNS trigger
LANGUAGE plpgsql AS $$
DECLARE
    v_gio_kt time := NEW.gio_bat_dau + interval '30 minutes';
    v_mo     gio_mo_cua%ROWTYPE;
BEGIN
    NEW.updated_at := now();

    IF NEW.trang_thai = 'da_huy' THEN
        RETURN NEW;
    END IF;
    -- Chỉ đổi trạng thái (da_dat → da_den → da_kham ...) thì không kiểm tra lại
    IF TG_OP = 'UPDATE'
       AND (NEW.bac_si_id, NEW.ghe_id, NEW.ngay, NEW.gio_bat_dau)
           IS NOT DISTINCT FROM (OLD.bac_si_id, OLD.ghe_id, OLD.ngay, OLD.gio_bat_dau)
       AND OLD.trang_thai <> 'da_huy' THEN
        RETURN NEW;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM nhan_vien
                   WHERE id = NEW.bac_si_id AND vai_tro = 'bac_si' AND dang_lam_viec) THEN
        RAISE EXCEPTION 'Nhân viên % không phải bác sĩ đang làm việc', NEW.bac_si_id;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM ghe WHERE id = NEW.ghe_id AND dang_hoat_dong) THEN
        RAISE EXCEPTION 'Ghế % không hoạt động', NEW.ghe_id;
    END IF;
    IF EXISTS (SELECT 1 FROM ngay_nghi WHERE ngay = NEW.ngay) THEN
        RAISE EXCEPTION 'Ngày % phòng khám nghỉ', NEW.ngay;
    END IF;
    SELECT * INTO v_mo FROM gio_mo_cua WHERE thu = extract(dow FROM NEW.ngay);
    IF NOT FOUND OR NEW.gio_bat_dau < v_mo.gio_mo OR v_gio_kt > v_mo.gio_dong THEN
        RAISE EXCEPTION 'Khung % ngày % nằm ngoài giờ mở cửa', NEW.gio_bat_dau, NEW.ngay;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM ca_truc
                   WHERE nhan_vien_id = NEW.bac_si_id AND ngay = NEW.ngay
                     AND gio_bat_dau <= NEW.gio_bat_dau AND gio_ket_thuc >= v_gio_kt) THEN
        RAISE EXCEPTION 'Bác sĩ % không có ca trực vào % lúc %', NEW.bac_si_id, NEW.ngay, NEW.gio_bat_dau;
    END IF;
    RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS tg_lich_hen_kiem_tra ON lich_hen;
CREATE TRIGGER tg_lich_hen_kiem_tra
    BEFORE INSERT OR UPDATE ON lich_hen
    FOR EACH ROW EXECUTE FUNCTION trg_kiem_tra_lich_hen();

-- ---------------------------------------------------------------------
-- L2. Danh sách bác sĩ của phiếu cũng bị khóa như các bảng con khác
-- ---------------------------------------------------------------------
DROP TRIGGER IF EXISTS tg_pdt_bac_si_khoa ON phieu_dieu_tri_bac_si;
CREATE TRIGGER tg_pdt_bac_si_khoa
    BEFORE INSERT OR UPDATE OR DELETE ON phieu_dieu_tri_bac_si
    FOR EACH ROW EXECUTE FUNCTION trg_bang_con_phieu_khoa();

-- ---------------------------------------------------------------------
-- L3. Lập phiếu: báo rõ khi lịch hẹn không tồn tại
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION trg_phieu_truoc_khi_tao() RETURNS trigger
LANGUAGE plpgsql AS $$
DECLARE v_lh lich_hen%ROWTYPE;
BEGIN
    SELECT * INTO v_lh FROM lich_hen WHERE id = NEW.lich_hen_id;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Không có lịch hẹn % — mọi lượt khám phải đi qua lịch hẹn (GĐ-07)', NEW.lich_hen_id;
    END IF;
    IF v_lh.trang_thai IN ('da_huy', 'khong_den') THEN
        RAISE EXCEPTION 'Lịch hẹn % đã hủy / không đến — không lập phiếu được', NEW.lich_hen_id;
    END IF;
    NEW.benh_nhan_id    := COALESCE(NEW.benh_nhan_id,    v_lh.benh_nhan_id);
    NEW.ghe_id          := COALESCE(NEW.ghe_id,          v_lh.ghe_id);
    NEW.bac_si_chinh_id := COALESCE(NEW.bac_si_chinh_id, v_lh.bac_si_id);
    IF NEW.benh_nhan_id <> v_lh.benh_nhan_id THEN
        RAISE EXCEPTION 'Bệnh nhân của phiếu khác bệnh nhân của lịch hẹn';
    END IF;
    RETURN NEW;
END $$;

-- ---------------------------------------------------------------------
-- L4. Dòng hóa đơn: giá & số lượng là snapshot (không sửa); khi hóa đơn đã thu tiền
--     hoặc đã hủy thì không thêm / xóa / đổi giảm giá nữa.
--     Cho phép ON DELETE SET NULL của khóa ngoại (chỉ đổi cột tham chiếu).
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION trg_khoa_chi_tiet_hoa_don() RETURNS trigger
LANGUAGE plpgsql AS $$
DECLARE
    v_hd       bigint := CASE WHEN TG_OP = 'DELETE' THEN OLD.hoa_don_id ELSE NEW.hoa_don_id END;
    v_tt       trang_thai_hoa_don;
    v_da_thu   boolean;
BEGIN
    IF TG_OP = 'UPDATE' THEN
        IF (NEW.hoa_don_id, NEW.loai, NEW.so_luong, NEW.don_gia)
           IS DISTINCT FROM (OLD.hoa_don_id, OLD.loai, OLD.so_luong, OLD.don_gia) THEN
            RAISE EXCEPTION 'Dòng hóa đơn giữ nguyên giá và số lượng lúc lập (QĐ-04) — hủy và lập hóa đơn mới nếu sai';
        END IF;
        IF NEW.giam_gia IS NOT DISTINCT FROM OLD.giam_gia THEN
            RETURN NEW;      -- chỉ đổi mô tả / cột tham chiếu
        END IF;
    END IF;

    SELECT trang_thai INTO v_tt FROM hoa_don WHERE id = v_hd;
    IF NOT FOUND THEN                       -- đang xóa dây chuyền cùng hóa đơn
        RETURN CASE WHEN TG_OP = 'DELETE' THEN OLD ELSE NEW END;
    END IF;
    v_da_thu := EXISTS (SELECT 1 FROM thanh_toan WHERE hoa_don_id = v_hd);
    IF v_tt = 'da_huy' OR v_da_thu THEN
        RAISE EXCEPTION 'Hóa đơn % đã % — không thay đổi dòng được',
            v_hd, CASE WHEN v_tt = 'da_huy' THEN 'hủy' ELSE 'thu tiền' END;
    END IF;
    RETURN CASE WHEN TG_OP = 'DELETE' THEN OLD ELSE NEW END;
END $$;

DROP TRIGGER IF EXISTS tg_cthd_khoa ON chi_tiet_hoa_don;
CREATE TRIGGER tg_cthd_khoa
    BEFORE INSERT OR UPDATE OR DELETE ON chi_tiet_hoa_don
    FOR EACH ROW EXECUTE FUNCTION trg_khoa_chi_tiet_hoa_don();

-- ---------------------------------------------------------------------
-- L5. Hủy hóa đơn: chỉ khi chưa thu tiền; đã hủy thì không khôi phục
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION trg_kiem_tra_huy_hoa_don() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
    IF OLD.trang_thai = 'da_huy' AND NEW.trang_thai <> 'da_huy' THEN
        RAISE EXCEPTION 'Hóa đơn % đã hủy, không khôi phục — lập hóa đơn mới', OLD.id;
    END IF;
    IF NEW.trang_thai = 'da_huy' AND OLD.trang_thai = 'hieu_luc'
       AND EXISTS (SELECT 1 FROM thanh_toan WHERE hoa_don_id = OLD.id) THEN
        RAISE EXCEPTION 'Hóa đơn % đã thu tiền — không hủy được (cần quy trình hoàn tiền, xem QĐ-11)', OLD.id;
    END IF;
    RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS tg_hoa_don_huy ON hoa_don;
CREATE TRIGGER tg_hoa_don_huy
    BEFORE UPDATE OF trang_thai ON hoa_don
    FOR EACH ROW EXECUTE FUNCTION trg_kiem_tra_huy_hoa_don();

-- ---------------------------------------------------------------------
-- L6. Khoản thu: không sửa số tiền / hóa đơn / hình thức.
--     Xóa (ghi nhầm) chỉ được khi ngày đó chưa đối soát.
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION trg_khoa_thanh_toan() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
    IF TG_OP = 'UPDATE' THEN
        IF (NEW.hoa_don_id, NEW.so_tien, NEW.hinh_thuc, NEW.thu_luc)
           IS DISTINCT FROM (OLD.hoa_don_id, OLD.so_tien, OLD.hinh_thuc, OLD.thu_luc) THEN
            RAISE EXCEPTION 'Không sửa khoản thu đã ghi — xóa khoản ghi nhầm (nếu chưa đối soát) rồi ghi lại';
        END IF;
        RETURN NEW;
    END IF;
    IF EXISTS (SELECT 1 FROM doi_soat_cuoi_ngay
                WHERE ngay = (OLD.thu_luc AT TIME ZONE 'Asia/Ho_Chi_Minh')::date) THEN
        RAISE EXCEPTION 'Ngày % đã đối soát — không xóa khoản thu', (OLD.thu_luc AT TIME ZONE 'Asia/Ho_Chi_Minh')::date;
    END IF;
    RETURN OLD;
END $$;

DROP TRIGGER IF EXISTS tg_thanh_toan_khoa ON thanh_toan;
CREATE TRIGGER tg_thanh_toan_khoa
    BEFORE UPDATE OR DELETE ON thanh_toan
    FOR EACH ROW EXECUTE FUNCTION trg_khoa_thanh_toan();

-- ---------------------------------------------------------------------
-- L7. Phân bổ giảm giá ở tổng: làm tròn XUỐNG 1.000đ cho các dòng, phần còn lại
--     vào dòng lớn nhất; nếu dòng lớn nhất không đủ chỗ thì rải tiếp sang dòng khác.
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION fn_giam_gia_tong(p_hoa_don_id bigint, p_so_tien numeric,
                                            p_ly_do text, p_nguoi_duyet bigint)
RETURNS void LANGUAGE plpgsql AS $$
DECLARE
    v_tong     numeric;
    v_con_lai  numeric;
    v_phan     numeric;
    r          record;
BEGIN
    IF EXISTS (SELECT 1 FROM thanh_toan WHERE hoa_don_id = p_hoa_don_id) THEN
        RAISE EXCEPTION 'Hóa đơn % đã có thanh toán — không đổi giảm giá', p_hoa_don_id;
    END IF;
    SELECT sum(round(don_gia * so_luong)) INTO v_tong FROM chi_tiet_hoa_don WHERE hoa_don_id = p_hoa_don_id;
    IF v_tong IS NULL OR v_tong = 0 THEN RAISE EXCEPTION 'Hóa đơn % không có giá trị', p_hoa_don_id; END IF;
    IF p_so_tien IS NULL OR p_so_tien < 0 OR p_so_tien > v_tong THEN
        RAISE EXCEPTION 'Số tiền giảm % không hợp lệ (tổng %)', p_so_tien, v_tong;
    END IF;

    UPDATE chi_tiet_hoa_don SET giam_gia = 0 WHERE hoa_don_id = p_hoa_don_id;
    v_con_lai := p_so_tien;

    -- Vòng 1: theo tỷ lệ, làm tròn xuống 1.000đ (không bao giờ vượt)
    FOR r IN SELECT id, round(don_gia * so_luong) AS goc FROM chi_tiet_hoa_don
              WHERE hoa_don_id = p_hoa_don_id ORDER BY round(don_gia * so_luong) DESC, id
    LOOP
        v_phan := LEAST(r.goc, floor(p_so_tien * r.goc / v_tong / 1000) * 1000, v_con_lai);
        UPDATE chi_tiet_hoa_don SET giam_gia = v_phan WHERE id = r.id;
        v_con_lai := v_con_lai - v_phan;
    END LOOP;

    -- Vòng 2: phần lẻ còn lại, ưu tiên dòng lớn nhất, không vượt giá trị dòng
    FOR r IN SELECT id, round(don_gia * so_luong) - giam_gia AS cho_trong FROM chi_tiet_hoa_don
              WHERE hoa_don_id = p_hoa_don_id ORDER BY round(don_gia * so_luong) DESC, id
    LOOP
        EXIT WHEN v_con_lai = 0;
        v_phan := LEAST(r.cho_trong, v_con_lai);
        UPDATE chi_tiet_hoa_don SET giam_gia = giam_gia + v_phan WHERE id = r.id;
        v_con_lai := v_con_lai - v_phan;
    END LOOP;

    UPDATE hoa_don SET kieu_giam = 'tong', ly_do_giam = p_ly_do, nguoi_duyet_giam_id = p_nguoi_duyet
     WHERE id = p_hoa_don_id;
END $$;

COMMIT;
