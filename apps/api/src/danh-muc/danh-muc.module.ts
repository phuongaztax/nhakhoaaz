import { Controller, Get, Inject, Injectable, Module } from '@nestjs/common';
import type { DanhMuc } from '@nhakhoa/shared';
import { sql } from 'kysely';
import { type Db, KYSELY } from '../database/database.module.js';

@Injectable()
export class DanhMucService {
  constructor(@Inject(KYSELY) private readonly db: Db) {}

  async layTatCa(): Promise<DanhMuc> {
    const [bac_si, ghe, dich_vu, ly_do_huy, thuoc, vat_tu, gio_mo_cua] = await Promise.all([
      this.db
        .selectFrom('nhan_vien')
        .select(['id', 'ho_ten', 'chuyen_mon', 'la_ban_thoi_gian'])
        .where('vai_tro', '=', 'bac_si')
        .where('dang_lam_viec', '=', true)
        .orderBy('ho_ten')
        .execute(),
      this.db.selectFrom('ghe').select(['id', 'ten']).where('dang_hoat_dong', '=', true).orderBy('id').execute(),
      this.db
        .selectFrom('danh_muc_dich_vu')
        .select([
          'id',
          'ma',
          'ten',
          'nhom',
          'theo_rang',
          'la_goi_lieu_trinh',
          'so_buoi_mac_dinh',
          sql<number | null>`fn_gia_dich_vu(id, current_date)`.as('don_gia'),
        ])
        .where('dang_su_dung', '=', true)
        .orderBy('la_goi_lieu_trinh')
        .orderBy('nhom')
        .orderBy('ten')
        .execute(),
      this.db.selectFrom('ly_do_huy').select(['id', 'ten']).where('dang_dung', '=', true).orderBy('id').execute(),
      this.db
        .selectFrom('v_ton_kho as v')
        .innerJoin('mat_hang as m', 'm.id', 'v.mat_hang_id')
        .select(['m.id', 'm.ma', 'm.ten', 'm.don_vi_tinh', 'm.gia_ban', sql<number>`v.ton_kho`.as('ton_kho')])
        .where('m.loai', '=', 'thuoc')
        .where('m.dang_su_dung', '=', true)
        .orderBy('m.ten')
        .execute(),
      this.db
        .selectFrom('v_ton_kho as v')
        .innerJoin('mat_hang as m', 'm.id', 'v.mat_hang_id')
        .select(['m.id', 'm.ma', 'm.ten', 'm.don_vi_tinh', sql<number>`v.ton_kho`.as('ton_kho')])
        .where('m.loai', '=', 'vat_tu')
        .where('m.dang_su_dung', '=', true)
        .orderBy('m.ten')
        .execute(),
      this.db.selectFrom('gio_mo_cua').select(['thu', 'gio_mo', 'gio_dong']).orderBy('thu').execute(),
    ]);
    return { bac_si, ghe, dich_vu, ly_do_huy, thuoc, vat_tu, gio_mo_cua };
  }
}

@Controller('danh-muc')
export class DanhMucController {
  constructor(private readonly service: DanhMucService) {}

  @Get()
  layTatCa(): Promise<DanhMuc> {
    return this.service.layTatCa();
  }
}

@Module({ controllers: [DanhMucController], providers: [DanhMucService] })
export class DanhMucModule {}
