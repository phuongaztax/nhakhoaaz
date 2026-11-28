import { Controller, Get, Inject, Injectable, Module, Query } from '@nestjs/common';
import { type BaoCaoThang, thangSchema } from '@nhakhoa/shared';
import { sql } from 'kysely';
import { congNgayVN, khoangThang } from '../common/thoi-gian.js';
import { ChoPhep } from '../common/xac-thuc.js';
import { type Db, KYSELY } from '../database/database.module.js';

@Injectable()
export class BaoCaoService {
  constructor(@Inject(KYSELY) private readonly db: Db) {}

  /** UC29 — tám câu quản lý hỏi hằng tháng (R1–R8), đọc từ view trong 03_views_bao_cao.sql */
  async thang(thang: string): Promise<BaoCaoThang> {
    const { dau, cuoi } = khoangThang(thang);
    // R2 chỉ tính những ngày đã qua (ngày tương lai chưa đặt hết là chuyện bình thường)
    const homQua = congNgayVN(-1);
    const cuoiR2 = cuoi < homQua ? cuoi : homQua;

    const [r1, r2, r3, r3Tong, r4, r5, r5Tong, r6, r7, r8] = await Promise.all([
      this.db
        .selectFrom('v_bc_r1_doanh_thu_bac_si')
        .select(['bac_si_id', 'bac_si', 'doanh_thu', 'so_dong_dich_vu', 'so_benh_nhan'])
        .where('thang', '=', dau)
        .orderBy('doanh_thu', 'desc')
        .execute(),
      dau <= cuoiR2
        ? sql<BaoCaoThang['r2_khung_trong'][number]>`select * from fn_bc_r2_khung_trong(${dau}::date, ${cuoiR2}::date) limit 20`
            .execute(this.db)
            .then((r) => r.rows)
        : Promise.resolve([]),
      this.db.selectFrom('v_bc_r3_lau_chua_quay_lai').selectAll().limit(100).execute(),
      this.db
        .selectFrom('v_bc_r3_lau_chua_quay_lai')
        .select((eb) => eb.fn.countAll<number>().as('n'))
        .executeTakeFirstOrThrow(),
      this.db
        .selectFrom('v_bc_r4_huy_lich')
        .select(['dich_vu', 'ly_do', 'ben_huy', 'so_lan_huy'])
        .where('thang', '=', dau)
        .orderBy('so_lan_huy', 'desc')
        .limit(30)
        .execute(),
      this.db.selectFrom('v_bc_r5_cong_no_benh_nhan').selectAll().limit(100).execute(),
      this.db
        .selectFrom('v_bc_r5_cong_no_benh_nhan')
        .select((eb) => [
          eb.fn.countAll<number>().as('so_khach'),
          sql<number>`coalesce(sum(tong_con_no), 0)`.as('tong_con_no'),
        ])
        .executeTakeFirstOrThrow(),
      this.db
        .selectFrom('v_bc_r6_lieu_trinh_dang_do')
        .select([
          'lieu_trinh_id',
          'ten',
          'ma_benh_nhan',
          'benh_nhan',
          'bac_si_phu_trach',
          'so_buoi_du_kien',
          'so_buoi_da_lam',
          'so_buoi_con_lai',
          'con_no',
        ])
        .orderBy('so_buoi_con_lai')
        .execute(),
      this.db.selectFrom('v_bc_r7_sap_het').select(['ma', 'ten', 'loai', 'don_vi_tinh', 'ton_kho', 'nguong_canh_bao']).execute(),
      this.db
        .selectFrom('v_bc_r8_doanh_thu_thang')
        .select(['thang', 'doanh_thu', 'da_thu', 'doanh_thu_thang_truoc', 'thay_doi_pct'])
        .where('thang', '<=', dau)
        .orderBy('thang')
        .execute(),
    ]);

    return {
      thang,
      r1_doanh_thu_bac_si: r1,
      r2_khung_trong: r2,
      r3_lau_chua_quay_lai: r3,
      r3_tong: r3Tong.n,
      r4_huy_lich: r4,
      r5_cong_no: r5,
      r5_tong: r5Tong,
      r6_lieu_trinh_dang_do: r6,
      r7_sap_het: r7,
      r8_doanh_thu_thang: r8,
    } as BaoCaoThang;
  }
}

@ChoPhep('quan_ly')
@Controller('bao-cao')
export class BaoCaoController {
  constructor(private readonly service: BaoCaoService) {}

  @Get()
  thang(@Query({ schema: thangSchema }) q: { thang: string }): Promise<BaoCaoThang> {
    return this.service.thang(q.thang);
  }
}

@Module({ controllers: [BaoCaoController], providers: [BaoCaoService] })
export class BaoCaoModule {}
