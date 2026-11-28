import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Inject,
  Injectable,
  Module,
  NotFoundException,
  Param,
  Patch,
  Post,
  Query,
  UnprocessableEntityException,
} from '@nestjs/common';
import {
  type CaTruc,
  type CaTrucInput,
  caTrucSchema,
  congNgay,
  id,
  khoangNgaySchema,
  saoChepCaSchema,
  type SaoChepCaInput,
} from '@nhakhoa/shared';
import { sql } from 'kysely';
import { homNayVN } from '../common/thoi-gian.js';
import { ChoPhep, NguoiDungHienTai, type NguoiDungPhien } from '../common/xac-thuc.js';
import { type Db, KYSELY } from '../database/database.module.js';

@Injectable()
export class CaTrucService {
  constructor(@Inject(KYSELY) private readonly db: Db) {}

  private truyVan() {
    return this.db
      .selectFrom('ca_truc as c')
      .innerJoin('nhan_vien as nv', 'nv.id', 'c.nhan_vien_id')
      .select([
        'c.id',
        'c.nhan_vien_id',
        'nv.ho_ten',
        'nv.vai_tro',
        'c.ngay',
        'c.gio_bat_dau',
        'c.gio_ket_thuc',
        'c.ghi_chu',
        sql<number>`(select count(*) from lich_hen lh
                      where lh.bac_si_id = c.nhan_vien_id and lh.ngay = c.ngay
                        and lh.trang_thai in ('da_dat', 'da_xac_nhan', 'da_den', 'da_kham')
                        and lh.gio_bat_dau >= c.gio_bat_dau and lh.gio_ket_thuc <= c.gio_ket_thuc)`.as('so_lich_hen'),
      ])
      .$castTo<CaTruc>();
  }

  /** UC25 — ca trực trong khoảng ngày (tối đa 6 tuần) */
  danhSach(tu: string, den: string): Promise<CaTruc[]> {
    if (den > congNgay(tu, 42)) throw new UnprocessableEntityException('Xem tối đa 6 tuần một lần');
    return this.truyVan()
      .where('c.ngay', '>=', tu)
      .where('c.ngay', '<=', den)
      .orderBy('c.ngay')
      .orderBy('c.gio_bat_dau')
      .orderBy('nv.ho_ten')
      .execute();
  }

  private async layMot(caId: number): Promise<CaTruc> {
    const c = await this.truyVan().where('c.id', '=', caId).executeTakeFirst();
    if (!c) throw new NotFoundException('Không tìm thấy ca trực');
    return c;
  }

  /** Ca của ngày đã qua là lịch sử, giữ nguyên để đối chiếu (R2) */
  private chanNgayDaQua(ngay: string) {
    if (ngay < homNayVN()) throw new UnprocessableEntityException('Không sửa ca trực của ngày đã qua');
  }

  private async kiemTraNhanVien(nhanVienId: number) {
    const nv = await this.db
      .selectFrom('nhan_vien')
      .select('dang_lam_viec')
      .where('id', '=', nhanVienId)
      .executeTakeFirst();
    if (!nv?.dang_lam_viec) throw new UnprocessableEntityException('Nhân viên không tồn tại hoặc đã nghỉ việc');
  }

  async tao(input: CaTrucInput, nd: NguoiDungPhien): Promise<CaTruc> {
    this.chanNgayDaQua(input.ngay);
    await this.kiemTraNhanVien(input.nhan_vien_id);
    const { id: moi } = await this.db
      .insertInto('ca_truc')
      .values({
        nhan_vien_id: input.nhan_vien_id,
        ngay: input.ngay,
        gio_bat_dau: input.gio_bat_dau,
        gio_ket_thuc: input.gio_ket_thuc,
        ghi_chu: input.ghi_chu ?? null,
        created_by: nd.id,
      })
      .returning('id')
      .executeTakeFirstOrThrow();
    return this.layMot(moi);
  }

  /** Trigger tg_ca_truc_giu_lich chặn nếu thay đổi bỏ rơi lịch hẹn (G3) */
  async sua(caId: number, input: CaTrucInput): Promise<CaTruc> {
    const cu = await this.layMot(caId);
    this.chanNgayDaQua(cu.ngay);
    this.chanNgayDaQua(input.ngay);
    if (input.nhan_vien_id !== cu.nhan_vien_id) await this.kiemTraNhanVien(input.nhan_vien_id);
    await this.db
      .updateTable('ca_truc')
      .set({
        nhan_vien_id: input.nhan_vien_id,
        ngay: input.ngay,
        gio_bat_dau: input.gio_bat_dau,
        gio_ket_thuc: input.gio_ket_thuc,
        ghi_chu: input.ghi_chu ?? null,
      })
      .where('id', '=', caId)
      .execute();
    return this.layMot(caId);
  }

  async xoa(caId: number): Promise<void> {
    const cu = await this.layMot(caId);
    this.chanNgayDaQua(cu.ngay);
    await this.db.deleteFrom('ca_truc').where('id', '=', caId).execute();
  }

  /**
   * Sao chép mọi ca của 7 ngày từ tuan_nguon sang 7 ngày từ tuan_dich.
   * Bỏ qua: ngày đã qua, ngày nghỉ, nhân viên đã nghỉ việc, ca chồng giờ với ca đã có.
   */
  async saoChep(input: SaoChepCaInput, nd: NguoiDungPhien): Promise<{ da_them: number; bo_qua: number }> {
    const lech = Math.round(
      (Date.parse(`${input.tuan_dich}T00:00:00Z`) - Date.parse(`${input.tuan_nguon}T00:00:00Z`)) / 86_400_000,
    );
    const { rows } = await sql<{ da_them: number; tong: number }>`
      with nguon as (
        select c.nhan_vien_id, c.ngay + ${lech}::int as ngay, c.gio_bat_dau, c.gio_ket_thuc, c.ghi_chu
          from ca_truc c join nhan_vien nv on nv.id = c.nhan_vien_id
         where c.ngay >= ${input.tuan_nguon}::date and c.ngay < ${input.tuan_nguon}::date + 7
           and nv.dang_lam_viec
      ), them as (
        insert into ca_truc (nhan_vien_id, ngay, gio_bat_dau, gio_ket_thuc, ghi_chu, created_by)
        select n.nhan_vien_id, n.ngay, n.gio_bat_dau, n.gio_ket_thuc, n.ghi_chu, ${nd.id}
          from nguon n
         where n.ngay >= current_date
           and not exists (select 1 from ngay_nghi nn where nn.ngay = n.ngay)
        on conflict do nothing
        returning 1
      )
      select (select count(*) from them)::int as da_them, (select count(*) from nguon)::int as tong`.execute(this.db);
    const { da_them, tong } = rows[0];
    return { da_them, bo_qua: tong - da_them };
  }
}

@Controller('ca-truc')
export class CaTrucController {
  constructor(private readonly service: CaTrucService) {}

  /** Mọi vai trò xem được (lễ tân cần biết bác sĩ nào trực) */
  @Get()
  danhSach(@Query({ schema: khoangNgaySchema }) q: { tu: string; den: string }): Promise<CaTruc[]> {
    return this.service.danhSach(q.tu, q.den);
  }

  @ChoPhep('quan_ly')
  @Post()
  tao(@Body({ schema: caTrucSchema }) body: CaTrucInput, @NguoiDungHienTai() nd: NguoiDungPhien): Promise<CaTruc> {
    return this.service.tao(body, nd);
  }

  @ChoPhep('quan_ly')
  @Post('sao-chep')
  @HttpCode(200)
  saoChep(@Body({ schema: saoChepCaSchema }) body: SaoChepCaInput, @NguoiDungHienTai() nd: NguoiDungPhien) {
    return this.service.saoChep(body, nd);
  }

  @ChoPhep('quan_ly')
  @Patch(':id')
  sua(@Param('id', { schema: id }) caId: number, @Body({ schema: caTrucSchema }) body: CaTrucInput): Promise<CaTruc> {
    return this.service.sua(caId, body);
  }

  @ChoPhep('quan_ly')
  @Delete(':id')
  @HttpCode(204)
  xoa(@Param('id', { schema: id }) caId: number): Promise<void> {
    return this.service.xoa(caId);
  }
}

@Module({ controllers: [CaTrucController], providers: [CaTrucService] })
export class CaTrucModule {}
