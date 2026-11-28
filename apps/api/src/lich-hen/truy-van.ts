import type { LichHen } from '@nhakhoa/shared';
import { sql } from 'kysely';
import type { Db } from '../database/database.module.js';

/** Câu truy vấn gốc trả về lịch hẹn đầy đủ thông tin hiển thị (kiểu LichHen) */
export function truyVanLichHen(db: Db) {
  return db
    .selectFrom('lich_hen as lh')
    .innerJoin('benh_nhan as bn', 'bn.id', 'lh.benh_nhan_id')
    .innerJoin('nhan_vien as bs', 'bs.id', 'lh.bac_si_id')
    .innerJoin('ghe as g', 'g.id', 'lh.ghe_id')
    .leftJoin('danh_muc_dich_vu as dv', 'dv.id', 'lh.dich_vu_du_kien_id')
    .leftJoin('ly_do_huy as ld', 'ld.id', 'lh.ly_do_huy_id')
    .leftJoin('phieu_dieu_tri as p', 'p.lich_hen_id', 'lh.id')
    .select((eb) => [
      'lh.id',
      'lh.ngay',
      'lh.gio_bat_dau',
      'lh.gio_ket_thuc',
      'lh.trang_thai',
      'lh.benh_nhan_id',
      'bn.ma_benh_nhan',
      'bn.ho_ten as benh_nhan_ten',
      'bn.nam_sinh',
      'bn.so_dien_thoai',
      'lh.bac_si_id',
      'bs.ho_ten as bac_si_ten',
      'lh.ghe_id',
      'g.ten as ghe_ten',
      'lh.dich_vu_du_kien_id',
      'dv.ten as dich_vu_ten',
      'lh.noi_dung',
      'lh.la_khach_vang_lai',
      'lh.lieu_trinh_id',
      'lh.ben_huy',
      'ld.ten as ly_do_huy',
      'p.id as phieu_id',
      sql<boolean>`p.hoan_tat_luc is not null`.as('phieu_hoan_tat'),
      eb
        .selectFrom('hoa_don as h')
        .select('h.id')
        .whereRef('h.phieu_dieu_tri_id', '=', 'p.id')
        .where('h.trang_thai', '=', 'hieu_luc')
        .limit(1)
        .as('hoa_don_id'),
    ])
    .$castTo<LichHen>();
}
