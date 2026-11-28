-- =====================================================================
-- 04_du_lieu_mac_dinh.sql — Dữ liệu danh mục cố định lấy từ đặc tả
-- (Chưa có bảng giá / danh mục dịch vụ vì dac-ta-phong-kham.md chưa có — GĐ-18)
-- =====================================================================

BEGIN;

-- Ba ghế máy
INSERT INTO ghe (ten) VALUES ('Ghế 1'), ('Ghế 2'), ('Ghế 3');

-- Giờ mở cửa: T2–T7 8h–20h, Chủ nhật 8h–17h (GĐ-04)
INSERT INTO gio_mo_cua (thu, gio_mo, gio_dong) VALUES
    (0, '08:00', '17:00'),
    (1, '08:00', '20:00'),
    (2, '08:00', '20:00'),
    (3, '08:00', '20:00'),
    (4, '08:00', '20:00'),
    (5, '08:00', '20:00'),
    (6, '08:00', '20:00');

-- Danh mục lý do hủy lịch (UC04, R4) — có thể bổ sung
INSERT INTO ly_do_huy (ten) VALUES
    ('Bận việc đột xuất'),
    ('Ốm / không khỏe'),
    ('Đổi ý, không muốn làm nữa'),
    ('Chi phí'),
    ('Đổi sang ngày khác'),
    ('Bác sĩ vắng / phòng khám đổi lịch'),
    ('Không liên lạc được'),
    ('Khác');

COMMIT;
