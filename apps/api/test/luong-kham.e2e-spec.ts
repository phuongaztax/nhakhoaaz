/**
 * Kiểm thử e2e luồng khám cốt lõi trên database NhaKhoaAZ_test (bản sao của NhaKhoaAZ).
 * `npm run test:e2e` tạo lại NhaKhoaAZ_test trước khi chạy → không đụng dữ liệu đang dùng.
 *
 * Test tự tạo nhân viên, ghế, dịch vụ, thuốc, ca trực riêng (tiền tố "KT") để không phụ thuộc
 * dữ liệu mẫu và chạy được vào bất kỳ giờ nào trong ngày.
 */
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { congNgay, homNay, type HoaDonChiTiet, type LichHen, type PhieuChiTiet } from '@nhakhoa/shared';
import { sql } from 'kysely';
import request from 'supertest';
import { AppModule } from '../src/app.module.js';
import { cauHinhApp } from '../src/cau-hinh-app.js';
import { type Db, taoKysely } from '../src/database/database.module.js';

process.loadEnvFile('.env');
const urlTest = process.env.DATABASE_URL_TEST;
if (!urlTest || !new URL(urlTest).pathname.endsWith('_test')) {
  throw new Error('DATABASE_URL_TEST phải trỏ tới database *_test');
}
process.env.DATABASE_URL = urlTest;

const MAT_KHAU = 'KiemThu@2026';
const HOM_NAY = homNay();
const NGAY_SAU = congNgay(HOM_NAY, 3);

let app: INestApplication;
let db: Db;
let leTan: ReturnType<typeof request.agent>;
let bacSi: ReturnType<typeof request.agent>;
let quanLy: ReturnType<typeof request.agent>;
const ids = {} as Record<
  'bs' | 'bsKhac' | 'ghe' | 'tram' | 'cao' | 'nieng' | 'thuoc' | 'lyDo' | 'bn' | 'bn2' | 'lichSau' | 'lichNay' | 'phieu' | 'hd',
  number
>;

async function taoNhanVien(ten: string, vaiTro: 'le_tan' | 'bac_si' | 'quan_ly', dangNhap: string) {
  const { id } = await db
    .insertInto('nhan_vien')
    .values({ ho_ten: ten, vai_tro: vaiTro })
    .returning('id')
    .executeTakeFirstOrThrow();
  await db
    .insertInto('tai_khoan')
    .values({ nhan_vien_id: id, ten_dang_nhap: dangNhap, mat_khau_hash: sql`crypt(${MAT_KHAU}, gen_salt('bf', 4))` })
    .execute();
  return id;
}

/** Ca trực cả ngày (theo giờ mở cửa) cho bác sĩ */
async function taoCaCaNgay(bacSiId: number, ngay: string) {
  await sql`
    insert into ca_truc (nhan_vien_id, ngay, gio_bat_dau, gio_ket_thuc)
    select ${bacSiId}, ${ngay}::date, gio_mo, gio_dong from gio_mo_cua where thu = extract(dow from ${ngay}::date)
  `.execute(db);
}

async function dangNhap(tenDangNhap: string) {
  const agent = request.agent(app.getHttpServer());
  await agent.post('/api/auth/dang-nhap').send({ ten_dang_nhap: tenDangNhap, mat_khau: MAT_KHAU }).expect(200);
  return agent;
}

beforeAll(async () => {
  db = taoKysely(urlTest);
  // Bỏ ngày nghỉ (nếu có) trùng ngày test
  await db.deleteFrom('ngay_nghi').where('ngay', 'in', [HOM_NAY, NGAY_SAU]).execute();

  ids.bs = await taoNhanVien('BS Kiểm Thử', 'bac_si', 'kt.bacsi');
  ids.bsKhac = await taoNhanVien('BS Kiểm Thử Hai', 'bac_si', 'kt.bacsi2');
  await taoNhanVien('LT Kiểm Thử', 'le_tan', 'kt.letan');
  await taoNhanVien('QL Kiểm Thử', 'quan_ly', 'kt.quanly');
  for (const n of [HOM_NAY, NGAY_SAU]) {
    await taoCaCaNgay(ids.bs, n);
    await taoCaCaNgay(ids.bsKhac, n);
  }

  ids.ghe = (await db.insertInto('ghe').values({ ten: 'Ghế KT' }).returning('id').executeTakeFirstOrThrow()).id;

  const dv = async (ma: string, ten: string, theoRang: boolean, goi: boolean, gia: number) => {
    const { id } = await db
      .insertInto('danh_muc_dich_vu')
      .values({ ma, ten, theo_rang: theoRang, la_goi_lieu_trinh: goi })
      .returning('id')
      .executeTakeFirstOrThrow();
    await db.insertInto('bang_gia').values({ dich_vu_id: id, don_gia: gia, hieu_luc_tu: '2020-01-01' }).execute();
    return id;
  };
  ids.tram = await dv('KT_TRAM', 'KT Trám', true, false, 200000);
  ids.cao = await dv('KT_CAO', 'KT Cạo vôi', false, false, 100000);
  ids.nieng = await dv('KT_NIENG', 'KT Niềng (gói)', false, true, 30000000);

  ids.thuoc = (
    await db
      .insertInto('mat_hang')
      .values({ ma: 'KT_TH', ten: 'KT Thuốc', loai: 'thuoc', don_vi_tinh: 'viên', gia_ban: 5000 })
      .returning('id')
      .executeTakeFirstOrThrow()
  ).id;
  await db.insertInto('giao_dich_kho').values({ mat_hang_id: ids.thuoc, loai: 'nhap', so_luong: 100 }).execute();
  ids.lyDo = (await db.selectFrom('ly_do_huy').select('id').orderBy('id').executeTakeFirstOrThrow()).id;

  const modul = await Test.createTestingModule({ imports: [AppModule] }).compile();
  app = cauHinhApp(modul.createNestApplication());
  await app.init();

  leTan = await dangNhap('kt.letan');
  bacSi = await dangNhap('kt.bacsi');
  quanLy = await dangNhap('kt.quanly');
});

afterAll(async () => {
  await app?.close();
  await db?.destroy();
});

describe('Đăng nhập & phân quyền', () => {
  it('chưa đăng nhập → 401', async () => {
    await request(app.getHttpServer()).get('/api/danh-muc').expect(401);
  });
  it('sai mật khẩu → 401, thông báo chung', async () => {
    const r = await request(app.getHttpServer())
      .post('/api/auth/dang-nhap')
      .send({ ten_dang_nhap: 'kt.letan', mat_khau: 'sai' })
      .expect(401);
    expect(r.body.message).toBe('Sai tên đăng nhập hoặc mật khẩu');
  });
  it('/auth/toi trả đúng vai trò', async () => {
    const r = await bacSi.get('/api/auth/toi').expect(200);
    expect(r.body).toMatchObject({ id: ids.bs, vai_tro: 'bac_si' });
  });
  it('lễ tân không xem được báo cáo', async () => {
    await leTan.get('/api/bao-cao?thang=2026-11').expect(403);
  });
});

describe('Bệnh nhân (UC07, UC08, QĐ-02)', () => {
  it('trẻ dưới 15 tuổi thiếu người giám hộ → 400', async () => {
    const r = await leTan
      .post('/api/benh-nhan')
      .send({ ho_ten: 'Bé KT', nam_sinh: new Date().getFullYear() - 6, so_dien_thoai: '0900000111' })
      .expect(400);
    expect(r.body.loi.map((l: { path: string }) => l.path)).toEqual(
      expect.arrayContaining(['nguoi_giam_ho_ten', 'ngay_sinh']),
    );
  });
  it('tạo người lớn và hai người dùng chung số', async () => {
    const a = await leTan
      .post('/api/benh-nhan')
      .send({ ho_ten: 'Nguyễn Kiểm Thử', nam_sinh: 1990, so_dien_thoai: '0900 000 111' })
      .expect(201);
    expect(a.body.so_dien_thoai).toBe('0900000111');
    expect(a.body.ma_benh_nhan).toMatch(/^BN\d{6}$/);
    ids.bn = a.body.id;
    const b = await leTan
      .post('/api/benh-nhan')
      .send({ ho_ten: 'Trần Kiểm Thử', nam_sinh: 1992, so_dien_thoai: '0900000111' })
      .expect(201);
    ids.bn2 = b.body.id;
    const tim = await leTan.get('/api/benh-nhan?q=0900000111').expect(200);
    expect(tim.body.map((x: { id: number }) => x.id)).toEqual(expect.arrayContaining([ids.bn, ids.bn2]));
    const timTen = await leTan.get(`/api/benh-nhan?q=${encodeURIComponent('nguyen kiem thu')}`).expect(200);
    expect(timTen.body.some((x: { id: number }) => x.id === ids.bn)).toBe(true);
  });
});

describe('Lịch hẹn (UC01–UC04)', () => {
  let gio: string;

  it('khung trống có bác sĩ kiểm thử và ghế KT', async () => {
    const r = await leTan.get(`/api/lich-hen/khung-trong?ngay=${NGAY_SAU}&bac_si_id=${ids.bs}`).expect(200);
    expect(r.body.length).toBeGreaterThan(0);
    gio = r.body[0].gio;
    expect(r.body[0].bac_si_trong[0].id).toBe(ids.bs);
  });

  it('đặt lịch thành công', async () => {
    const r = await leTan
      .post('/api/lich-hen')
      .send({ benh_nhan_id: ids.bn, bac_si_id: ids.bs, ghe_id: ids.ghe, ngay: NGAY_SAU, gio_bat_dau: gio, dich_vu_du_kien_id: ids.tram })
      .expect(201);
    expect(r.body).toMatchObject({ trang_thai: 'da_dat', ghe_id: ids.ghe, bac_si_id: ids.bs });
    ids.lichSau = r.body.id;
  });

  it('khung trống bỏ qua khung bệnh nhân đã có lịch', async () => {
    const r = await leTan.get(`/api/lich-hen/khung-trong?ngay=${NGAY_SAU}&benh_nhan_id=${ids.bn}`).expect(200);
    expect(r.body.some((k: { gio: string }) => k.gio === gio)).toBe(false);
  });

  it('trùng bác sĩ cùng khung → 409', async () => {
    const r = await leTan
      .post('/api/lich-hen')
      .send({ benh_nhan_id: ids.bn2, bac_si_id: ids.bs, ngay: NGAY_SAU, gio_bat_dau: gio })
      .expect(409);
    expect(r.body.message).toMatch(/Bác sĩ đã có lịch|Ghế đã có lịch|hết ghế/);
  });

  it('giờ lẻ (không đúng khung 30 phút) → 400', async () => {
    await leTan
      .post('/api/lich-hen')
      .send({ benh_nhan_id: ids.bn2, bac_si_id: ids.bs, ngay: NGAY_SAU, gio_bat_dau: '10:15' })
      .expect(400);
  });

  it('bác sĩ không hẹn hộ bác sĩ khác → 403', async () => {
    await bacSi
      .post('/api/lich-hen')
      .send({ benh_nhan_id: ids.bn2, bac_si_id: ids.bsKhac, ngay: NGAY_SAU, gio_bat_dau: gio })
      .expect(403);
  });

  it('đổi lịch sang khung khác', async () => {
    const khung = await leTan.get(`/api/lich-hen/khung-trong?ngay=${NGAY_SAU}&bac_si_id=${ids.bs}`).expect(200);
    const moi = khung.body.find((k: { gio: string }) => k.gio !== gio).gio;
    const r = await leTan
      .patch(`/api/lich-hen/${ids.lichSau}`)
      .send({ bac_si_id: ids.bs, ghe_id: ids.ghe, ngay: NGAY_SAU, gio_bat_dau: moi })
      .expect(200);
    expect(r.body.gio_bat_dau.slice(0, 5)).toBe(moi);
  });

  it('hủy thiếu lý do → 400; đủ thông tin → đã hủy', async () => {
    await leTan.post(`/api/lich-hen/${ids.lichSau}/huy`).send({ ben_huy: 'benh_nhan' }).expect(400);
    const r = await leTan
      .post(`/api/lich-hen/${ids.lichSau}/huy`)
      .send({ ben_huy: 'benh_nhan', ly_do_huy_id: ids.lyDo, ghi_chu: 'Kiểm thử' })
      .expect(200);
    expect(r.body.trang_thai).toBe('da_huy');
    expect(r.body.ly_do_huy).toBeTruthy();
    await leTan.post(`/api/lich-hen/${ids.lichSau}/huy`).send({ ben_huy: 'benh_nhan', ly_do_huy_id: ids.lyDo }).expect(409);
  });
});

describe('Lượt khám hôm nay → phiếu → hóa đơn → thu tiền', () => {
  it('tiếp đón lịch hôm nay', async () => {
    // Đặt thẳng trong DB lúc mở cửa để test không phụ thuộc giờ chạy (API không cho đặt khung đã qua)
    const { id } = await db
      .insertInto('lich_hen')
      .values({
        benh_nhan_id: ids.bn,
        bac_si_id: ids.bs,
        ghe_id: ids.ghe,
        ngay: HOM_NAY,
        gio_bat_dau: sql`(select gio_mo from gio_mo_cua where thu = extract(dow from current_date))`,
      })
      .returning('id')
      .executeTakeFirstOrThrow();
    ids.lichNay = id;
    const r = await leTan.post(`/api/lich-hen/${id}/tiep-don`).expect(200);
    expect((r.body as LichHen).trang_thai).toBe('da_den');
    const hangCho = await bacSi.get(`/api/kham/hang-cho?ngay=${HOM_NAY}`).expect(200);
    expect(hangCho.body.some((l: LichHen) => l.id === id)).toBe(true);
  });

  it('lễ tân không lập phiếu; bác sĩ khác không lập phiếu của người khác', async () => {
    await leTan.post('/api/phieu').send({ lich_hen_id: ids.lichNay }).expect(403);
    const bacSi2 = await dangNhap('kt.bacsi2');
    await bacSi2.post('/api/phieu').send({ lich_hen_id: ids.lichNay }).expect(403);
  });

  it('bác sĩ lập phiếu → lịch thành "đã khám"', async () => {
    const r = await bacSi.post('/api/phieu').send({ lich_hen_id: ids.lichNay }).expect(201);
    const p = r.body as PhieuChiTiet;
    expect(p.bac_si_chinh_id).toBe(ids.bs);
    ids.phieu = p.id;
    const lh = await leTan.get(`/api/lich-hen/${ids.lichNay}`).expect(200);
    expect(lh.body.trang_thai).toBe('da_kham');
  });

  it('ghi dịch vụ theo răng: thiếu răng / sai FDI bị chặn', async () => {
    const base = { dich_vu_id: ids.tram, bac_si_thuc_hien_id: ids.bs };
    await bacSi.post(`/api/phieu/${ids.phieu}/dong`).send({ ...base, pham_vi: 'rang' }).expect(400);
    await bacSi.post(`/api/phieu/${ids.phieu}/dong`).send({ ...base, pham_vi: 'rang', so_rang: 19 }).expect(400);
    await bacSi.post(`/api/phieu/${ids.phieu}/dong`).send({ ...base, pham_vi: 'toan_ham' }).expect(422);
  });

  it('thêm trám răng 36 (BS chính), cạo vôi (BS cùng làm), thuốc', async () => {
    await bacSi
      .post(`/api/phieu/${ids.phieu}/dong`)
      .send({ dich_vu_id: ids.tram, pham_vi: 'rang', so_rang: 36, bac_si_thuc_hien_id: ids.bs })
      .expect(201);
    await bacSi
      .post(`/api/phieu/${ids.phieu}/dong`)
      .send({ dich_vu_id: ids.cao, pham_vi: 'toan_ham', bac_si_thuc_hien_id: ids.bsKhac })
      .expect(201);
    const r = await bacSi
      .post(`/api/phieu/${ids.phieu}/thuoc`)
      .send({ mat_hang_id: ids.thuoc, lieu_dung: 'Uống 1 viên x 2 lần/ngày', so_luong: 10 })
      .expect(201);
    const p = r.body as PhieuChiTiet;
    expect(p.dong).toHaveLength(2);
    expect(p.bac_si.map((b) => b.vai_tro).sort()).toEqual(['chinh', 'cung_lam']);
    expect(p.thuoc[0].so_luong).toBe(10);
  });

  it('chưa hoàn tất thì lễ tân chưa lập được hóa đơn', async () => {
    const r = await leTan.post('/api/hoa-don').send({ phieu_dieu_tri_id: ids.phieu }).expect(422);
    expect(r.body.message).toMatch(/chưa hoàn tất/);
  });

  it('hoàn tất; sửa sau đó bắt buộc lý do và được lưu vết', async () => {
    await bacSi.post(`/api/phieu/${ids.phieu}/hoan-tat`).expect(200);
    await bacSi.patch(`/api/phieu/${ids.phieu}`).send({ chan_doan: 'Sâu răng' }).expect(422);
    const r = await bacSi
      .patch(`/api/phieu/${ids.phieu}`)
      .send({ chan_doan: 'Sâu răng ngà', ly_do_sua: 'Bổ sung chẩn đoán' })
      .expect(200);
    const p = r.body as PhieuChiTiet;
    expect(p.phien_ban).toBe(2);
    expect(p.lich_su_sua[0]).toMatchObject({ phien_ban: 1, ly_do_sua: 'Bổ sung chẩn đoán' });
  });

  it('lập hóa đơn: 200.000 + 100.000 + 10 × 5.000 = 350.000', async () => {
    const choLap = await leTan.get('/api/hoa-don/cho-lap').expect(200);
    expect(choLap.body.some((x: { phieu_id: number }) => x.phieu_id === ids.phieu)).toBe(true);
    const r = await leTan.post('/api/hoa-don').send({ phieu_dieu_tri_id: ids.phieu }).expect(201);
    const hd = r.body as HoaDonChiTiet;
    expect(hd.tong_tien).toBe(350000);
    expect(hd.dong).toHaveLength(3);
    ids.hd = hd.id;
    await leTan.post('/api/hoa-don').send({ phieu_dieu_tri_id: ids.phieu }).expect(409);
  });

  it('phiếu đã có hóa đơn thì không thêm dịch vụ', async () => {
    const r = await bacSi
      .post(`/api/phieu/${ids.phieu}/dong`)
      .send({ dich_vu_id: ids.tram, pham_vi: 'rang', so_rang: 37, bac_si_thuc_hien_id: ids.bs, ly_do_sua: 'Thêm' })
      .expect(409);
    expect(r.body.message).toMatch(/đã lập hóa đơn/);
  });

  it('giảm 10% ở tổng → phân bổ xuống dòng, tổng 315.000', async () => {
    const r = await leTan
      .post(`/api/hoa-don/${ids.hd}/giam-gia`)
      .send({ kieu: 'phan_tram', gia_tri: 10, ly_do: 'Khách quen' })
      .expect(200);
    const hd = r.body as HoaDonChiTiet;
    expect(hd.tong_giam).toBe(35000);
    expect(hd.tong_tien).toBe(315000);
    expect(hd.dong.reduce((s, d) => s + d.giam_gia, 0)).toBe(35000);
  });

  it('thu 2 lần, không thu vượt nợ, không hủy khi đã thu', async () => {
    let r = await leTan
      .post(`/api/hoa-don/${ids.hd}/thanh-toan`)
      .send({ so_tien: 200000, hinh_thuc: 'tien_mat' })
      .expect(200);
    expect((r.body as HoaDonChiTiet).con_no).toBe(115000);
    r = await leTan.post(`/api/hoa-don/${ids.hd}/thanh-toan`).send({ so_tien: 200000, hinh_thuc: 'tien_mat' }).expect(422);
    expect(r.body.message).toMatch(/vượt số còn nợ/);
    await leTan.post(`/api/hoa-don/${ids.hd}/huy`).send({ ly_do: 'test' }).expect(422);
    await leTan.post(`/api/hoa-don/${ids.hd}/giam-gia`).send({ kieu: 'tien', gia_tri: 1000, ly_do: 'x' }).expect(422);
    r = await leTan
      .post(`/api/hoa-don/${ids.hd}/thanh-toan`)
      .send({ so_tien: 115000, hinh_thuc: 'chuyen_khoan', ma_giao_dich_nh: 'FTKT001' })
      .expect(200);
    expect((r.body as HoaDonChiTiet).con_no).toBe(0);
    expect((r.body as HoaDonChiTiet).thanh_toan).toHaveLength(2);
  });

  it('báo cáo tháng: doanh thu chia theo bác sĩ thực hiện (QĐ-01)', async () => {
    const r = await quanLy.get(`/api/bao-cao?thang=${HOM_NAY.slice(0, 7)}`).expect(200);
    const r1 = r.body.r1_doanh_thu_bac_si as { bac_si_id: number; doanh_thu: number }[];
    const chinh = r1.find((x) => x.bac_si_id === ids.bs)?.doanh_thu ?? 0;
    const cungLam = r1.find((x) => x.bac_si_id === ids.bsKhac)?.doanh_thu ?? 0;
    expect(chinh + cungLam).toBe(315000);
    expect(cungLam).toBeGreaterThan(0);
  });
});

describe('Liệu trình (GĐ-10)', () => {
  it('tạo liệu trình gói → có hóa đơn trọn gói', async () => {
    const r = await bacSi
      .post('/api/lieu-trinh')
      .send({ benh_nhan_id: ids.bn, dich_vu_id: ids.nieng, bac_si_phu_trach_id: ids.bs, ten: 'Niềng KT', tong_gia: 10000000, so_buoi_du_kien: 12 })
      .expect(201);
    expect(r.body).toMatchObject({ tong_gia: 10000000, so_buoi_da_lam: 0, con_no: 10000000 });
    expect(r.body.hoa_don_id).toBeTruthy();
  });
  it('dịch vụ thường không tạo được liệu trình', async () => {
    await bacSi
      .post('/api/lieu-trinh')
      .send({ benh_nhan_id: ids.bn, dich_vu_id: ids.tram, bac_si_phu_trach_id: ids.bs, ten: 'x', tong_gia: 1, so_buoi_du_kien: 1 })
      .expect(422);
  });
});
