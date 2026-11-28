-- =====================================================================
-- 01_tao_database.sql — Tạo database NhaKhoaAZ
-- Chạy khi kết nối vào database "postgres" (không chạy trong NhaKhoaAZ).
-- Tên có chữ hoa nên luôn phải đặt trong ngoặc kép: "NhaKhoaAZ".
-- =====================================================================

CREATE DATABASE "NhaKhoaAZ"
    WITH ENCODING   = 'UTF8'
         TEMPLATE   = template0;

COMMENT ON DATABASE "NhaKhoaAZ" IS
    'Hệ thống quản lý phòng khám nha khoa — xem docs/use-case.md và database/quyet-dinh.md';

ALTER DATABASE "NhaKhoaAZ" SET timezone TO 'Asia/Ho_Chi_Minh';
