import type { HoaDonTomTat } from '@nhakhoa/shared';
import { sql } from 'kysely';
import type { Db } from '../database/database.module.js';

/** Hóa đơn tóm tắt: tổng, đã thu, còn nợ lấy từ view v_hoa_don_tong_hop (QĐ-06) */
export function truyVanHoaDonTomTat(db: Db) {
  return db
    .selectFrom('v_hoa_don_tong_hop as h')
    .innerJoin('benh_nhan as bn', 'bn.id', 'h.benh_nhan_id')
    .select([
      'h.id',
      'h.ma_hoa_don',
      'h.ngay_lap',
      'h.benh_nhan_id',
      'bn.ho_ten as benh_nhan_ten',
      'bn.ma_benh_nhan',
      sql<'phieu' | 'lieu_trinh'>`case when h.lieu_trinh_id is not null then 'lieu_trinh' else 'phieu' end`.as('loai'),
      'h.trang_thai',
      'h.tong_tien',
      'h.da_thu',
      'h.con_no',
    ])
    .$castTo<HoaDonTomTat>();
}
