#!/bin/sh
# =====================================================================
# Sao chép NhaKhoaAZ (Docker trên máy) lên một PostgreSQL trên cloud (vd Neon).
#
#   DICH_URL='postgresql://user:pass@host/neondb?sslmode=require' sh database/chuyen-len-cloud.sh
#
# - Chạy ở thư mục gốc repo (Git Bash). Dùng pg_dump/pg_restore 17 có sẵn trong container nhakhoa-postgres.
# - Database đích phải TRỐNG (project Neon mới). Script dừng nếu đích đã có bảng nhan_vien.
# - Nạp theo 3 phần của pg_restore: pre-data (bảng) → data → post-data (khóa, index, TRIGGER).
#   Trigger được tạo SAU khi nạp dữ liệu → không chạy lại (tránh nhân đôi sổ kho, vật tư định mức…).
# - Không in chuỗi kết nối ra màn hình.
# =====================================================================
set -eu
: "${DICH_URL:?Đặt biến DICH_URL = chuỗi kết nối database đích}"
export MSYS_NO_PATHCONV=1
C=nhakhoa-postgres

echo "== Kiểm tra database đích"
docker exec -e DICH_URL="$DICH_URL" "$C" sh -c '
  psql "$DICH_URL" -v ON_ERROR_STOP=1 -At -c "select version()" | cut -c1-40
  if [ "$(psql "$DICH_URL" -At -c "select to_regclass('"'"'public.nhan_vien'"'"') is not null")" = "t" ]; then
    echo "Database đích đã có dữ liệu NhaKhoaAZ — dừng để không ghi đè"; exit 1
  fi'

echo "== Xuất NhaKhoaAZ từ Docker"
docker exec "$C" sh -c 'pg_dump -U "$POSTGRES_USER" -d NhaKhoaAZ -Fc --no-owner --no-privileges -f /tmp/nhakhoa.dump'

echo "== Nạp lên cloud: pre-data → data → post-data"
docker exec -e DICH_URL="$DICH_URL" "$C" sh -c '
  set -e
  for phan in pre-data data post-data; do
    echo "   $phan"
    pg_restore --no-owner --no-privileges --exit-on-error --section=$phan -d "$DICH_URL" /tmp/nhakhoa.dump
  done
  DB=$(psql "$DICH_URL" -At -c "select current_database()")
  psql "$DICH_URL" -q -c "ALTER DATABASE \"$DB\" SET timezone TO '"'"'Asia/Ho_Chi_Minh'"'"'"
  rm -f /tmp/nhakhoa.dump'

echo "== Kiểm tra dữ liệu trên cloud (98_kiem_tra_du_lieu.sql)"
docker cp database/98_kiem_tra_du_lieu.sql "$C":/tmp/98.sql >/dev/null
docker exec -e DICH_URL="$DICH_URL" "$C" sh -c '
  psql "$DICH_URL" -At -f /tmp/98.sql | awk -F"|" "{print \$NF}" | sort | uniq -c
  psql "$DICH_URL" -At -c "select '"'"'bệnh nhân: '"'"' || count(*) from benh_nhan" -c "select '"'"'lịch hẹn: '"'"' || count(*) from lich_hen" -c "show timezone"'
echo "== Xong"
