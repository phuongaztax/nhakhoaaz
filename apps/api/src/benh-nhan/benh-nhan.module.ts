import { randomBytes } from 'node:crypto';
import { mkdir, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import {
  BadRequestException,
  Body,
  Controller,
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
  Res,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import type { Response } from 'express';
import {
  ANH_SCAN_TOI_DA_MB,
  benhNhanSoHoaSchema,
  type BenhNhanSoHoaInput,
  SO_HO_SO_GIAY,
  type ThongKeSoHoa,
  type BenhNhan,
  type BenhNhanChiTiet,
  benhNhanSuaSchema,
  type BenhNhanSuaInput,
  benhNhanTaoSchema,
  type BenhNhanTaoInput,
  type BenhNhanTimKiem,
  id,
  type PhieuTomTat,
  timBenhNhanSchema,
} from '@nhakhoa/shared';
import { sql } from 'kysely';
import { ChoPhep, NguoiDungHienTai, type NguoiDungPhien } from '../common/xac-thuc.js';
import { type Db, KYSELY } from '../database/database.module.js';
import { truyVanHoaDonTomTat } from '../hoa-don/truy-van.js';
import { truyVanLieuTrinh } from '../kham/truy-van.js';
import { truyVanLichHen } from '../lich-hen/truy-van.js';

const COT_BENH_NHAN = [
  'id',
  'ma_benh_nhan',
  'ho_ten',
  'nam_sinh',
  'ngay_sinh',
  'gioi_tinh',
  'so_dien_thoai',
  'dia_chi',
  'nguoi_giam_ho_ten',
  'quan_he_giam_ho',
  'tien_su_benh',
  'di_ung',
  'ghi_chu',
  'so_hoa_tu_ho_so_giay',
  'ngay_kham_cuoi_ho_so_giay',
  'created_at',
] as const;
const coAnhScan = sql<boolean>`anh_scan_url is not null`.as('co_anh_scan');

/** Thư mục lưu ảnh scan hồ sơ giấy (UC10) — nằm ngoài git, chỉ API đọc được */
export function thuMucTaiLen(): string {
  return path.resolve(process.env.THU_MUC_TAI_LEN ?? 'uploads', 'scan');
}

/** Nhận diện kiểu file theo vài byte đầu, không tin Content-Type trình duyệt gửi lên */
function nhanDienFile(buf: Buffer): { duoi: string; mime: string } | null {
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return { duoi: 'jpg', mime: 'image/jpeg' };
  if (buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])))
    return { duoi: 'png', mime: 'image/png' };
  if (buf.subarray(0, 4).toString('latin1') === 'RIFF' && buf.subarray(8, 12).toString('latin1') === 'WEBP')
    return { duoi: 'webp', mime: 'image/webp' };
  if (buf.subarray(0, 5).toString('latin1') === '%PDF-') return { duoi: 'pdf', mime: 'application/pdf' };
  return null;
}
const MIME_THEO_DUOI: Record<string, string> = {
  jpg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  pdf: 'application/pdf',
};

interface FileTaiLen {
  buffer: Buffer;
  size: number;
}

@Injectable()
export class BenhNhanService {
  constructor(@Inject(KYSELY) private readonly db: Db) {}

  /** UC07 — Tra cứu theo SĐT (đầu số), mã BN, hoặc tên (không dấu). SĐT không duy nhất (QĐ-02). */
  async tim(q: string): Promise<BenhNhanTimKiem[]> {
    const so = q.replace(/[\s.-]/g, '');
    let qb = this.db
      .selectFrom('benh_nhan as bn')
      .select([
        'bn.id',
        'bn.ma_benh_nhan',
        'bn.ho_ten',
        'bn.nam_sinh',
        'bn.gioi_tinh',
        'bn.so_dien_thoai',
        'bn.nguoi_giam_ho_ten',
        'bn.di_ung',
        sql<string | null>`greatest((select max(p.thoi_gian_kham)::date from phieu_dieu_tri p where p.benh_nhan_id = bn.id), bn.ngay_kham_cuoi_ho_so_giay)`.as(
          'lan_kham_cuoi',
        ),
        sql<number>`coalesce((select sum(h.con_no) from v_hoa_don_tong_hop h where h.benh_nhan_id = bn.id and h.trang_thai = 'hieu_luc'), 0)`.as(
          'con_no',
        ),
      ])
      .where('bn.luu_tru', '=', false);

    if (/^\+?\d{3,}$/.test(so)) qb = qb.where('bn.so_dien_thoai', 'like', `${so}%`);
    else if (/^bn\d+$/i.test(so)) qb = qb.where('bn.ma_benh_nhan', '=', so.toUpperCase());
    else qb = qb.where(sql<boolean>`f_khong_dau(bn.ho_ten) like '%' || f_khong_dau(${q}) || '%'`);

    return qb.orderBy('bn.ho_ten').orderBy('bn.nam_sinh').limit(30).$castTo<BenhNhanTimKiem>().execute();
  }

  async layMot(benhNhanId: number): Promise<BenhNhan> {
    const bn = await this.db
      .selectFrom('benh_nhan')
      .select([...COT_BENH_NHAN, coAnhScan])
      .where('id', '=', benhNhanId)
      .$castTo<BenhNhan>()
      .executeTakeFirst();
    if (!bn) throw new NotFoundException('Không tìm thấy bệnh nhân');
    return bn;
  }

  async chiTiet(benhNhanId: number): Promise<BenhNhanChiTiet> {
    const benh_nhan = await this.layMot(benhNhanId);
    const [cung_so_dien_thoai, lich_hen, lich_su, hoa_don, lieu_trinh] = await Promise.all([
      this.db
        .selectFrom('benh_nhan')
        .select(['id', 'ma_benh_nhan', 'ho_ten', 'nam_sinh'])
        .where('so_dien_thoai', '=', benh_nhan.so_dien_thoai)
        .where('id', '<>', benhNhanId)
        .$castTo<BenhNhanChiTiet['cung_so_dien_thoai'][number]>()
        .execute(),
      truyVanLichHen(this.db)
        .where('lh.benh_nhan_id', '=', benhNhanId)
        .orderBy('lh.ngay', 'desc')
        .orderBy('lh.gio_bat_dau', 'desc')
        .limit(30)
        .execute(),
      sql<PhieuTomTat>`
        select p.id, p.thoi_gian_kham, bs.ho_ten as bac_si_ten, p.chan_doan, p.hoan_tat_luc,
               coalesce((select json_agg(json_build_object(
                          'dich_vu_ten', dv.ten, 'pham_vi', c.pham_vi, 'so_rang', c.so_rang,
                          'bac_si_ten', b2.ho_ten) order by c.id)
                        from chi_tiet_dieu_tri c
                        join danh_muc_dich_vu dv on dv.id = c.dich_vu_id
                        join nhan_vien b2 on b2.id = c.bac_si_thuc_hien_id
                        where c.phieu_id = p.id), '[]') as dong,
               coalesce((select json_agg(json_build_object(
                          'ten', m.ten, 'lieu_dung', d.lieu_dung, 'so_luong', d.so_luong,
                          'don_vi_tinh', m.don_vi_tinh) order by d.id)
                        from don_thuoc d join mat_hang m on m.id = d.mat_hang_id
                        where d.phieu_id = p.id), '[]') as thuoc
          from phieu_dieu_tri p
          join nhan_vien bs on bs.id = p.bac_si_chinh_id
         where p.benh_nhan_id = ${benhNhanId}
         order by p.thoi_gian_kham desc
         limit 30`
        .execute(this.db)
        .then((r) => r.rows),
      truyVanHoaDonTomTat(this.db).where('h.benh_nhan_id', '=', benhNhanId).orderBy('h.ngay_lap', 'desc').execute(),
      truyVanLieuTrinh(this.db).where('lt.benh_nhan_id', '=', benhNhanId).orderBy('lt.ngay_bat_dau', 'desc').execute(),
    ]);
    const tong_con_no = hoa_don.filter((h) => h.trang_thai === 'hieu_luc').reduce((s, h) => s + h.con_no, 0);
    return { benh_nhan, cung_so_dien_thoai, lich_hen, lich_su, hoa_don, lieu_trinh, tong_con_no };
  }

  /** UC08 */
  async tao(input: BenhNhanTaoInput, nd: NguoiDungPhien): Promise<BenhNhan> {
    const { id: moi } = await this.db
      .insertInto('benh_nhan')
      .values({
        ho_ten: input.ho_ten,
        nam_sinh: input.nam_sinh,
        ngay_sinh: input.ngay_sinh ?? null,
        gioi_tinh: input.gioi_tinh ?? null,
        so_dien_thoai: input.so_dien_thoai,
        dia_chi: input.dia_chi ?? null,
        nguoi_giam_ho_ten: input.nguoi_giam_ho_ten ?? null,
        quan_he_giam_ho: input.quan_he_giam_ho ?? null,
        tien_su_benh: input.tien_su_benh ?? null,
        di_ung: input.di_ung ?? null,
        ghi_chu: input.ghi_chu ?? null,
        so_hoa_tu_ho_so_giay: input.ngay_kham_cuoi_ho_so_giay !== undefined,
        ngay_kham_cuoi_ho_so_giay: input.ngay_kham_cuoi_ho_so_giay ?? null,
        created_by: nd.id,
      })
      .returning('id')
      .executeTakeFirstOrThrow();
    return this.layMot(moi);
  }

  /** UC10 — số hóa hồ sơ giấy: tạo bệnh nhân có ngày khám cuối của hồ sơ giấy (GĐ-15) */
  soHoa(input: BenhNhanSoHoaInput, nd: NguoiDungPhien): Promise<BenhNhan> {
    return this.tao(input, nd);
  }

  async thongKeSoHoa(): Promise<ThongKeSoHoa> {
    const [dem, gan_day] = await Promise.all([
      this.db
        .selectFrom('benh_nhan')
        .select([
          sql<number>`count(*)`.as('da_so_hoa'),
          sql<number>`count(*) filter (where (created_at at time zone 'Asia/Ho_Chi_Minh')::date = current_date)`.as(
            'hom_nay',
          ),
        ])
        .where('so_hoa_tu_ho_so_giay', '=', true)
        .executeTakeFirstOrThrow(),
      this.db
        .selectFrom('benh_nhan as bn')
        .select([
          'bn.id',
          'bn.ma_benh_nhan',
          'bn.ho_ten',
          'bn.nam_sinh',
          'bn.gioi_tinh',
          'bn.so_dien_thoai',
          'bn.nguoi_giam_ho_ten',
          'bn.di_ung',
          'bn.ngay_kham_cuoi_ho_so_giay',
          'bn.created_at',
          sql<string | null>`bn.ngay_kham_cuoi_ho_so_giay`.as('lan_kham_cuoi'),
          sql<number>`0`.as('con_no'),
          sql<boolean>`bn.anh_scan_url is not null`.as('co_anh_scan'),
        ])
        .where('bn.so_hoa_tu_ho_so_giay', '=', true)
        .orderBy('bn.created_at', 'desc')
        .orderBy('bn.id', 'desc')
        .limit(15)
        .$castTo<ThongKeSoHoa['gan_day'][number]>()
        .execute(),
    ]);
    return { ...dem, muc_tieu: SO_HO_SO_GIAY, gan_day };
  }

  /** Lưu ảnh scan phiếu giấy; thay ảnh cũ nếu có */
  async luuAnhScan(benhNhanId: number, file: FileTaiLen | undefined): Promise<BenhNhan> {
    if (!file) throw new BadRequestException('Chọn file ảnh hoặc PDF');
    const kieu = nhanDienFile(file.buffer);
    if (!kieu) throw new BadRequestException('Chỉ nhận ảnh JPG, PNG, WEBP hoặc PDF');
    const cu = await this.db
      .selectFrom('benh_nhan')
      .select('anh_scan_url')
      .where('id', '=', benhNhanId)
      .executeTakeFirst();
    if (!cu) throw new NotFoundException('Không tìm thấy bệnh nhân');

    const thuMuc = thuMucTaiLen();
    await mkdir(thuMuc, { recursive: true });
    const ten = `bn${benhNhanId}-${Date.now()}-${randomBytes(4).toString('hex')}.${kieu.duoi}`;
    await writeFile(path.join(thuMuc, ten), file.buffer);
    await this.db
      .updateTable('benh_nhan')
      .set({ anh_scan_url: ten, so_hoa_tu_ho_so_giay: true, updated_at: sql`now()` })
      .where('id', '=', benhNhanId)
      .execute();
    if (cu.anh_scan_url) await rm(path.join(thuMuc, path.basename(cu.anh_scan_url)), { force: true });
    return this.layMot(benhNhanId);
  }

  async layAnhScan(benhNhanId: number): Promise<{ duongDan: string; mime: string }> {
    const bn = await this.db
      .selectFrom('benh_nhan')
      .select('anh_scan_url')
      .where('id', '=', benhNhanId)
      .executeTakeFirst();
    if (!bn?.anh_scan_url) throw new NotFoundException('Bệnh nhân chưa có ảnh scan');
    const ten = path.basename(bn.anh_scan_url);
    return {
      duongDan: path.join(thuMucTaiLen(), ten),
      mime: MIME_THEO_DUOI[ten.split('.').pop() ?? ''] ?? 'application/octet-stream',
    };
  }

  async sua(benhNhanId: number, input: BenhNhanSuaInput): Promise<BenhNhan> {
    await this.layMot(benhNhanId);
    const thayDoi: Record<string, unknown> = Object.fromEntries(Object.entries(input).filter(([, v]) => v !== undefined));
    if (thayDoi.ngay_kham_cuoi_ho_so_giay) thayDoi.so_hoa_tu_ho_so_giay = true;
    if (Object.keys(thayDoi).length) {
      await this.db
        .updateTable('benh_nhan')
        .set({ ...thayDoi, updated_at: sql`now()` })
        .where('id', '=', benhNhanId)
        .execute();
    }
    return this.layMot(benhNhanId);
  }
}

@Controller('benh-nhan')
export class BenhNhanController {
  constructor(private readonly service: BenhNhanService) {}

  @Get()
  tim(@Query({ schema: timBenhNhanSchema }) q: { q: string }): Promise<BenhNhanTimKiem[]> {
    return this.service.tim(q.q);
  }

  @ChoPhep('le_tan')
  @Get('so-hoa/thong-ke')
  thongKeSoHoa(): Promise<ThongKeSoHoa> {
    return this.service.thongKeSoHoa();
  }

  @ChoPhep('le_tan')
  @Post('so-hoa')
  soHoa(
    @Body({ schema: benhNhanSoHoaSchema }) body: BenhNhanSoHoaInput,
    @NguoiDungHienTai() nd: NguoiDungPhien,
  ): Promise<BenhNhan> {
    return this.service.soHoa(body, nd);
  }

  @ChoPhep('le_tan')
  @Post(':id/anh-scan')
  @HttpCode(200)
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: ANH_SCAN_TOI_DA_MB * 1024 * 1024, files: 1 } }))
  luuAnhScan(
    @Param('id', { schema: id }) benhNhanId: number,
    @UploadedFile() file: FileTaiLen | undefined,
  ): Promise<BenhNhan> {
    return this.service.luuAnhScan(benhNhanId, file);
  }

  @Get(':id/anh-scan')
  async layAnhScan(@Param('id', { schema: id }) benhNhanId: number, @Res() res: Response): Promise<void> {
    const { duongDan, mime } = await this.service.layAnhScan(benhNhanId);
    res.setHeader('Content-Type', mime);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'private, no-store');
    res.sendFile(duongDan, (e) => {
      if (e && !res.headersSent) res.status(404).json({ message: 'Không tìm thấy file ảnh scan' });
    });
  }

  @Get(':id')
  chiTiet(@Param('id', { schema: id }) benhNhanId: number): Promise<BenhNhanChiTiet> {
    return this.service.chiTiet(benhNhanId);
  }

  @ChoPhep('le_tan')
  @Post()
  tao(
    @Body({ schema: benhNhanTaoSchema }) body: BenhNhanTaoInput,
    @NguoiDungHienTai() nd: NguoiDungPhien,
  ): Promise<BenhNhan> {
    return this.service.tao(body, nd);
  }

  /** Lễ tân sửa thông tin hành chính; bác sĩ cập nhật tiền sử, dị ứng */
  @ChoPhep('le_tan', 'bac_si')
  @Patch(':id')
  sua(
    @Param('id', { schema: id }) benhNhanId: number,
    @Body({ schema: benhNhanSuaSchema }) body: BenhNhanSuaInput,
  ): Promise<BenhNhan> {
    return this.service.sua(benhNhanId, body);
  }
}

@Module({ controllers: [BenhNhanController], providers: [BenhNhanService] })
export class BenhNhanModule {}
