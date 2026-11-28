import type { LieuTrinh } from '@nhakhoa/shared';
import { sql } from 'kysely';
import type { Db } from '../database/database.module.js';

/** Liệu trình kèm số buổi đã làm và công nợ của hóa đơn liệu trình (GĐ-10) */
export function truyVanLieuTrinh(db: Db) {
  return db
    .selectFrom('lieu_trinh as lt')
    .innerJoin('danh_muc_dich_vu as dv', 'dv.id', 'lt.dich_vu_id')
    .innerJoin('nhan_vien as bs', 'bs.id', 'lt.bac_si_phu_trach_id')
    .leftJoin('v_hoa_don_tong_hop as h', (j) =>
      j.onRef('h.lieu_trinh_id', '=', 'lt.id').on('h.trang_thai', '=', 'hieu_luc'),
    )
    .select([
      'lt.id',
      'lt.benh_nhan_id',
      'lt.ten',
      'dv.ten as dich_vu_ten',
      'lt.bac_si_phu_trach_id',
      'bs.ho_ten as bac_si_ten',
      'lt.tong_gia',
      'lt.so_buoi_du_kien',
      sql<number>`(select count(distinct c.buoi_thu)::int from chi_tiet_dieu_tri c where c.lieu_trinh_id = lt.id)`.as(
        'so_buoi_da_lam',
      ),
      'lt.ngay_bat_dau',
      'lt.trang_thai',
      'h.id as hoa_don_id',
      sql<number>`coalesce(h.da_thu, 0)`.as('da_thu'),
      sql<number>`coalesce(h.con_no, 0)`.as('con_no'),
    ])
    .$castTo<LieuTrinh>();
}
