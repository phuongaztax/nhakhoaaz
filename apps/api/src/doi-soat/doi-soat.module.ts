import { Body, Controller, Get, Inject, Injectable, Module, Post, Query, UnprocessableEntityException } from '@nestjs/common';
import {
  type DoiSoatDaGhi,
  type DoiSoatInput,
  type DoiSoatNgay,
  doiSoatSchema,
  type KhoanThuTrongNgay,
  ngaySchema,
  thangSchema,
} from '@nhakhoa/shared';
import { sql } from 'kysely';
import { homNayVN, khoangThang } from '../common/thoi-gian.js';
import { ChoPhep, NguoiDungHienTai, type NguoiDungPhien } from '../common/xac-thuc.js';
import { type Db, KYSELY } from '../database/database.module.js';

const ngayVN = sql<string>`(tt.thu_luc at time zone 'Asia/Ho_Chi_Minh')::date`;

@Injectable()
export class DoiSoatService {
  constructor(@Inject(KYSELY) private readonly db: Db) {}

  private truyVanDaGhi() {
    return this.db
      .selectFrom('doi_soat_cuoi_ngay as d')
      .innerJoin('nhan_vien as nv', 'nv.id', 'd.nhan_vien_id')
      .select([
        'd.id',
        'd.ngay',
        'd.tien_mat_he_thong',
        'd.tien_mat_dem',
        'd.chenh_lech',
        'd.tong_chuyen_khoan',
        'd.ghi_chu',
        'nv.ho_ten as nhan_vien_ten',
        'd.created_at',
      ])
      .$castTo<DoiSoatDaGhi>();
  }

  /** UC24 — số liệu hệ thống của một ngày (tính lại mỗi lần xem) + bản đối soát đã ghi */
  async xem(ngay: string): Promise<DoiSoatNgay> {
    const [khoan_thu, da_doi_soat] = await Promise.all([
      this.db
        .selectFrom('thanh_toan as tt')
        .innerJoin('hoa_don as h', 'h.id', 'tt.hoa_don_id')
        .innerJoin('benh_nhan as bn', 'bn.id', 'h.benh_nhan_id')
        .innerJoin('nhan_vien as nv', 'nv.id', 'tt.nguoi_thu_id')
        .select([
          'tt.id',
          'tt.thu_luc',
          'tt.so_tien',
          'tt.hinh_thuc',
          'tt.ma_giao_dich_nh',
          'h.id as hoa_don_id',
          'h.ma_hoa_don',
          'bn.ho_ten as benh_nhan_ten',
          'nv.ho_ten as nguoi_thu_ten',
        ])
        .where(ngayVN, '=', ngay)
        .orderBy('tt.thu_luc')
        .$castTo<KhoanThuTrongNgay>()
        .execute(),
      this.truyVanDaGhi().where('d.ngay', '=', ngay).executeTakeFirst(),
    ]);
    const tong = (h: KhoanThuTrongNgay['hinh_thuc']) =>
      khoan_thu.filter((k) => k.hinh_thuc === h).reduce((s, k) => s + k.so_tien, 0);
    return {
      ngay,
      tien_mat_he_thong: tong('tien_mat'),
      tong_chuyen_khoan: tong('chuyen_khoan'),
      khoan_thu,
      da_doi_soat: da_doi_soat ?? null,
    };
  }

  /** Ghi (hoặc đếm lại) két. Trigger tự tính tiền mặt hệ thống và bắt ghi chú khi lệch (G6). */
  async ghi(input: DoiSoatInput, nd: NguoiDungPhien): Promise<DoiSoatNgay> {
    if (input.ngay > homNayVN()) throw new UnprocessableEntityException('Không đối soát cho ngày chưa tới');
    await this.db
      .insertInto('doi_soat_cuoi_ngay')
      .values({
        ngay: input.ngay,
        tien_mat_he_thong: 0, // trigger tính lại
        tien_mat_dem: input.tien_mat_dem,
        nhan_vien_id: nd.id,
        ghi_chu: input.ghi_chu ?? null,
      })
      .onConflict((oc) =>
        oc.column('ngay').doUpdateSet({
          tien_mat_dem: input.tien_mat_dem,
          ghi_chu: input.ghi_chu ?? null,
          nhan_vien_id: nd.id,
          created_at: sql`now()`,
        }),
      )
      .execute();
    return this.xem(input.ngay);
  }

  lichSu(thang: string): Promise<DoiSoatDaGhi[]> {
    const { dau, cuoi } = khoangThang(thang);
    return this.truyVanDaGhi().where('d.ngay', '>=', dau).where('d.ngay', '<=', cuoi).orderBy('d.ngay', 'desc').execute();
  }
}

@ChoPhep('le_tan')
@Controller('doi-soat')
export class DoiSoatController {
  constructor(private readonly service: DoiSoatService) {}

  @Get()
  xem(@Query({ schema: ngaySchema }) q: { ngay: string }): Promise<DoiSoatNgay> {
    return this.service.xem(q.ngay);
  }

  @Post()
  ghi(@Body({ schema: doiSoatSchema }) body: DoiSoatInput, @NguoiDungHienTai() nd: NguoiDungPhien): Promise<DoiSoatNgay> {
    return this.service.ghi(body, nd);
  }

  @Get('lich-su')
  lichSu(@Query({ schema: thangSchema }) q: { thang: string }): Promise<DoiSoatDaGhi[]> {
    return this.service.lichSu(q.thang);
  }
}

@Module({ controllers: [DoiSoatController], providers: [DoiSoatService] })
export class DoiSoatModule {}
