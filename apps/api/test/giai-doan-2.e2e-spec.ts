/**
 * Kiểm thử e2e giai đoạn 2 trên NhaKhoaAZ_test: nhắc lịch & SMS (UC05–06), số hóa hồ sơ (UC10),
 * vật tư (UC16), đối soát (UC24), ca trực (UC25), bảng giá (UC26), kho (UC27–28), nhân viên (UC30).
 * Dữ liệu riêng tiền tố "KT2" để không đụng dữ liệu mẫu hay file test khác.
 */
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import {
  type CaTruc,
  congNgay,
  type DichVuBangGia,
  type DoiSoatNgay,
  homNay,
  type MatHangTon,
  type NhacLichDong,
  type NhanVien,
  type PhieuChiTiet,
  type TinNhanSms,
} from '@nhakhoa/shared';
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
process.env.THU_MUC_TAI_LEN = 'uploads-test';
delete process.env.SMS_NHA_CUNG_CAP;

const MAT_KHAU = 'KiemThu@2026';
const HOM_NAY = homNay();
const NGAY_A = congNgay(HOM_NAY, 5);
const NGAY_B = congNgay(HOM_NAY, 6);

let app: INestApplication;
let db: Db;
let leTan: ReturnType<typeof request.agent>;
let bacSi: ReturnType<typeof request.agent>;
let quanLy: ReturnType<typeof request.agent>;
const ids = {} as Record<'bs' | 'lt' | 'ql' | 'ghe' | 'bn' | 'vatTu' | 'dichVu', number>;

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

async function dangNhap(tenDangNhap: string, matKhau = MAT_KHAU) {
  const agent = request.agent(app.getHttpServer());
  await agent.post('/api/auth/dang-nhap').send({ ten_dang_nhap: tenDangNhap, mat_khau: matKhau }).expect(200);
  return agent;
}

/** Giờ mở cửa của một ngày (để ca trực & lịch hẹn hợp lệ ở mọi ngày trong tuần) */
async function gioMo(ngay: string) {
  return db
    .selectFrom('gio_mo_cua')
    .select(['gio_mo', 'gio_dong'])
    .where('thu', '=', new Date(`${ngay}T00:00:00Z`).getUTCDay())
    .executeTakeFirstOrThrow();
}

/** Lịch hẹn hợp lệ của bác sĩ kiểm thử ở khung đầu ngày */
async function taoLich(ngay: string, gio?: string) {
  const g = await gioMo(ngay);
  const { id } = await db
    .insertInto('lich_hen')
    .values({ benh_nhan_id: ids.bn, bac_si_id: ids.bs, ghe_id: ids.ghe, ngay, gio_bat_dau: gio ?? g.gio_mo })
    .returning('id')
    .executeTakeFirstOrThrow();
  return id;
}

beforeAll(async () => {
  db = taoKysely(urlTest);
  await db.deleteFrom('ngay_nghi').where('ngay', 'in', [HOM_NAY, NGAY_A, NGAY_B, congNgay(NGAY_A, 7)]).execute();

  ids.bs = await taoNhanVien('BS KT2', 'bac_si', 'kt2.bacsi');
  ids.lt = await taoNhanVien('LT KT2', 'le_tan', 'kt2.letan');
  ids.ql = await taoNhanVien('QL KT2', 'quan_ly', 'kt2.quanly');
  for (const n of [NGAY_A, NGAY_B]) {
    const g = await gioMo(n);
    await db.insertInto('ca_truc').values({ nhan_vien_id: ids.bs, ngay: n, gio_bat_dau: g.gio_mo, gio_ket_thuc: g.gio_dong }).execute();
  }
  ids.ghe = (await db.insertInto('ghe').values({ ten: 'Ghế KT2' }).returning('id').executeTakeFirstOrThrow()).id;
  ids.bn = (
    await db
      .insertInto('benh_nhan')
      .values({ ho_ten: 'Đặng Văn KT2', nam_sinh: 1980, so_dien_thoai: '0900000222' })
      .returning('id')
      .executeTakeFirstOrThrow()
  ).id;
  ids.vatTu = (
    await db
      .insertInto('mat_hang')
      .values({ ma: 'KT2_VT', ten: 'KT2 Găng tay', loai: 'vat_tu', don_vi_tinh: 'đôi', nguong_canh_bao: 5 })
      .returning('id')
      .executeTakeFirstOrThrow()
  ).id;
  await db.insertInto('giao_dich_kho').values({ mat_hang_id: ids.vatTu, loai: 'nhap', so_luong: 10 }).execute();
  ids.dichVu = (
    await db
      .insertInto('danh_muc_dich_vu')
      .values({ ma: 'KT2_KHAM', ten: 'KT2 Khám', theo_rang: false })
      .returning('id')
      .executeTakeFirstOrThrow()
  ).id;
  await db.insertInto('bang_gia').values({ dich_vu_id: ids.dichVu, don_gia: 100000, hieu_luc_tu: '2020-01-01' }).execute();

  const modul = await Test.createTestingModule({ imports: [AppModule] }).compile();
  app = cauHinhApp(modul.createNestApplication());
  await app.init();

  leTan = await dangNhap('kt2.letan');
  bacSi = await dangNhap('kt2.bacsi');
  quanLy = await dangNhap('kt2.quanly');
});

afterAll(async () => {
  await app?.close();
  await db?.destroy();
});

describe('Nhắc lịch & SMS (UC05, UC06)', () => {
  let lichId: number;
  let tinId: number;

  it('bác sĩ không dùng chức năng nhắc lịch → 403', async () => {
    await bacSi.get(`/api/nhac-lich?ngay=${NGAY_A}`).expect(403);
  });

  it('danh sách nhắc có lịch hẹn của ngày', async () => {
    lichId = await taoLich(NGAY_A);
    const { body } = await leTan.get(`/api/nhac-lich?ngay=${NGAY_A}`).expect(200);
    const d = (body as NhacLichDong[]).find((x) => x.lich_hen.id === lichId);
    expect(d).toMatchObject({ so_lan_goi: 0, ket_qua_cuoi: null, sms: null });
  });

  it('không nghe máy 2 lần → chỉ 1 tin chờ nhắn, nội dung không dấu', async () => {
    await leTan.post('/api/nhac-lich').send({ lich_hen_id: lichId, ket_qua: 'khong_nghe_may' }).expect(201);
    const { body } = await leTan.post('/api/nhac-lich').send({ lich_hen_id: lichId, ket_qua: 'khong_nghe_may' }).expect(201);
    expect(body).toMatchObject({ so_lan_goi: 2, ket_qua_cuoi: 'khong_nghe_may', sms: { trang_thai: 'cho_gui' } });
    const tin = ((await leTan.get('/api/sms').expect(200)).body as TinNhanSms[]).filter((t) => t.lich_hen_id === lichId);
    expect(tin).toHaveLength(1);
    expect(tin[0].noi_dung).toContain('Dang Van KT2');
    tinId = tin[0].id;
  });

  it('chưa tích hợp nhà cung cấp: gửi → 503, nhắn tay → nhan_tay', async () => {
    expect((await leTan.get('/api/sms/nha-cung-cap').expect(200)).body).toEqual({ nha_cung_cap: null });
    await leTan.post(`/api/sms/${tinId}/gui`).expect(503);
    const { body } = await leTan.post(`/api/sms/${tinId}/da-nhan-tay`).expect(200);
    expect(body).toMatchObject({ trang_thai: 'nhan_tay' });
    expect(body.gui_luc).not.toBeNull();
    await leTan.post(`/api/sms/${tinId}/da-nhan-tay`).expect(409);
  });

  it('khách xác nhận → lịch "Đã xác nhận"; lịch đã hủy không nhắc được', async () => {
    const { body } = await leTan.post('/api/nhac-lich').send({ lich_hen_id: lichId, ket_qua: 'da_xac_nhan' }).expect(201);
    expect(body.lich_hen.trang_thai).toBe('da_xac_nhan');
    const huy = await taoLich(NGAY_A, congGio((await gioMo(NGAY_A)).gio_mo, 30));
    await db
      .updateTable('lich_hen')
      .set({ trang_thai: 'da_huy', huy_luc: sql`now()`, ben_huy: 'benh_nhan', nguoi_ghi_nhan_huy_id: ids.lt, ly_do_huy_id: 1 })
      .where('id', '=', huy)
      .execute();
    await leTan.post('/api/nhac-lich').send({ lich_hen_id: huy, ket_qua: 'da_xac_nhan' }).expect(422);
  });
});

function congGio(gio: string, phut: number) {
  const [h, m] = gio.split(':').map(Number);
  const t = h * 60 + m + phut;
  return `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`;
}

describe('Ca trực (UC25)', () => {
  it('không xóa được ca đang có lịch hẹn; xóa được ca trống', async () => {
    const ca = ((await leTan.get(`/api/ca-truc?tu=${NGAY_A}&den=${NGAY_A}`).expect(200)).body as CaTruc[]).find(
      (c) => c.nhan_vien_id === ids.bs,
    )!;
    expect(ca.so_lich_hen).toBeGreaterThan(0);
    await leTan.delete(`/api/ca-truc/${ca.id}`).expect(403);
    const { body } = await quanLy.delete(`/api/ca-truc/${ca.id}`).expect(422);
    expect(body.message).toContain('đang có');

    const caB = ((await quanLy.get(`/api/ca-truc?tu=${NGAY_B}&den=${NGAY_B}`).expect(200)).body as CaTruc[]).find(
      (c) => c.nhan_vien_id === ids.bs,
    )!;
    await quanLy.delete(`/api/ca-truc/${caB.id}`).expect(204);
  });

  it('thêm ca chồng giờ → 409; ca ngày đã qua → 422', async () => {
    const g = await gioMo(NGAY_A);
    const ca = { nhan_vien_id: ids.bs, ngay: NGAY_A, gio_bat_dau: g.gio_mo.slice(0, 5), gio_ket_thuc: congGio(g.gio_mo, 60) };
    await quanLy.post('/api/ca-truc').send(ca).expect(409);
    await quanLy.post('/api/ca-truc').send({ ...ca, ngay: congNgay(HOM_NAY, -1) }).expect(422);
    await quanLy.post('/api/ca-truc').send({ ...ca, gio_ket_thuc: ca.gio_bat_dau }).expect(400);
  });

  it('chép ca tuần → bỏ qua ca đã có', async () => {
    const { body } = await quanLy
      .post('/api/ca-truc/sao-chep')
      .send({ tuan_nguon: NGAY_A, tuan_dich: congNgay(NGAY_A, 7) })
      .expect(200);
    expect(body.da_them).toBeGreaterThan(0);
    const lan2 = await quanLy
      .post('/api/ca-truc/sao-chep')
      .send({ tuan_nguon: NGAY_A, tuan_dich: congNgay(NGAY_A, 7) })
      .expect(200);
    expect(lan2.body.da_them).toBe(0);
  });
});

describe('Bảng giá (UC26)', () => {
  it('lễ tân xem được nhưng không đặt giá', async () => {
    await leTan.get('/api/bang-gia').expect(200);
    await leTan.post('/api/bang-gia').send({ dich_vu_id: ids.dichVu, don_gia: 1, hieu_luc_tu: NGAY_A }).expect(403);
  });

  it('đặt giá hẹn ngày sau → giá hiện tại không đổi; ngày đã qua → 422; xóa giá hẹn', async () => {
    const { body } = await quanLy
      .post('/api/bang-gia')
      .send({ dich_vu_id: ids.dichVu, don_gia: 120000, hieu_luc_tu: NGAY_A })
      .expect(201);
    const dv = body as DichVuBangGia;
    expect(dv.gia_hien_tai).toBe(100000);
    expect(dv.gia_tiep_theo).toMatchObject({ don_gia: 120000, hieu_luc_tu: NGAY_A });
    await quanLy
      .post('/api/bang-gia')
      .send({ dich_vu_id: ids.dichVu, don_gia: 1, hieu_luc_tu: congNgay(HOM_NAY, -1) })
      .expect(422);
    const sau = (await quanLy.delete(`/api/bang-gia/${dv.gia_tiep_theo!.id}`).expect(200)).body as DichVuBangGia;
    expect(sau.gia_tiep_theo).toBeNull();
    expect(sau.lich_su_gia[0].hieu_luc_den).toBeNull();
  });

  it('thêm dịch vụ kèm giá ban đầu; trùng mã → 409', async () => {
    const moi = { ma: 'kt2_moi', ten: 'KT2 Dịch vụ mới', theo_rang: true, la_goi_lieu_trinh: false, don_gia: 50000 };
    const { body } = await quanLy.post('/api/dich-vu').send(moi).expect(201);
    expect(body).toMatchObject({ ma: 'KT2_MOI', gia_hien_tai: 50000 });
    await quanLy.post('/api/dich-vu').send(moi).expect(409);
  });

  it('định mức chỉ nhận vật tư', async () => {
    const { body } = await quanLy
      .put(`/api/dich-vu/${ids.dichVu}/dinh-muc`)
      .send({ dong: [{ mat_hang_id: ids.vatTu, so_luong: 2 }] })
      .expect(200);
    expect(body.dinh_muc).toEqual([expect.objectContaining({ mat_hang_id: ids.vatTu, so_luong: 2 })]);
  });
});

describe('Vật tư trên phiếu (UC16) & kho (UC27, UC28)', () => {
  let phieuId: number;

  it('ghi dịch vụ trừ vật tư theo định mức; ghi thêm và bỏ dòng', async () => {
    const lich = await taoLich(NGAY_A, congGio((await gioMo(NGAY_A)).gio_mo, 60));
    await db.updateTable('lich_hen').set({ trang_thai: 'da_den' }).where('id', '=', lich).execute();
    phieuId = (await bacSi.post('/api/phieu').send({ lich_hen_id: lich }).expect(201)).body.id;
    let p = (
      await bacSi
        .post(`/api/phieu/${phieuId}/dong`)
        .send({ dich_vu_id: ids.dichVu, pham_vi: 'khong_theo_rang', bac_si_thuc_hien_id: ids.bs })
        .expect(201)
    ).body as PhieuChiTiet;
    expect(p.vat_tu).toEqual([expect.objectContaining({ mat_hang_id: ids.vatTu, so_luong: 2, tu_dinh_muc: true })]);

    p = (await bacSi.post(`/api/phieu/${phieuId}/vat-tu`).send({ mat_hang_id: ids.vatTu, so_luong: 4 }).expect(201))
      .body as PhieuChiTiet;
    expect(p.vat_tu).toHaveLength(2);
    await leTan.post(`/api/phieu/${phieuId}/vat-tu`).send({ mat_hang_id: ids.vatTu, so_luong: 1 }).expect(403);
  });

  it('tồn 10 − 2 − 4 = 4 ≤ ngưỡng 5 → có cảnh báo', async () => {
    const ton = ((await quanLy.get('/api/kho').expect(200)).body as MatHangTon[]).find((m) => m.id === ids.vatTu)!;
    expect(ton).toMatchObject({ ton_kho: 4, duoi_nguong: true });
    const cb = (await quanLy.get('/api/kho/canh-bao').expect(200)).body as { mat_hang_id: number }[];
    expect(cb.some((c) => c.mat_hang_id === ids.vatTu)).toBe(true);
    await leTan.get('/api/kho').expect(403);
  });

  it('bỏ dòng vật tư dùng thêm → hoàn kho', async () => {
    const p = (await bacSi.get(`/api/phieu/${phieuId}`).expect(200)).body as PhieuChiTiet;
    const them = p.vat_tu.find((v) => !v.tu_dinh_muc)!;
    await bacSi.delete(`/api/phieu/${phieuId}/vat-tu/${them.id}`).expect(200);
    const ton = ((await quanLy.get('/api/kho').expect(200)).body as MatHangTon[]).find((m) => m.id === ids.vatTu)!;
    expect(ton.ton_kho).toBe(8);
  });

  it('hủy hỏng vượt tồn → 422; kiểm kê ghi chênh lệch; nhập kho đóng cảnh báo', async () => {
    await quanLy.post('/api/kho/huy-hong').send({ mat_hang_id: ids.vatTu, so_luong: 100, ghi_chu: 'rách' }).expect(422);
    await quanLy.post('/api/kho/huy-hong').send({ mat_hang_id: ids.vatTu, so_luong: 4, ghi_chu: 'rách' }).expect(201);
    const kk = (await quanLy.post('/api/kho/kiem-ke').send({ mat_hang_id: ids.vatTu, so_dem: 3 }).expect(201)).body;
    expect(kk).toMatchObject({ ton_kho: 3, chenh_lech: -1 });
    const cb = ((await quanLy.get('/api/kho/canh-bao').expect(200)).body as { mat_hang_id: number }[]).some(
      (c) => c.mat_hang_id === ids.vatTu,
    );
    expect(cb).toBe(true);
    await quanLy.post('/api/kho/nhap').send({ mat_hang_id: ids.vatTu, so_luong: 50, nha_cung_cap: 'KT2 NCC' }).expect(201);
    const conMo = ((await quanLy.get('/api/kho/canh-bao').expect(200)).body as { mat_hang_id: number }[]).some(
      (c) => c.mat_hang_id === ids.vatTu,
    );
    expect(conMo).toBe(false);
    const so = (await quanLy.get(`/api/kho/${ids.vatTu}/so-kho`).expect(200)).body as { ton_sau: number }[];
    expect(so[0].ton_sau).toBe(53);
  });
});

describe('Đối soát cuối ngày (UC24)', () => {
  it('két lệch không ghi chú → 422; có ghi chú → lưu; ngày tương lai → 422', async () => {
    const { body: xem } = await leTan.get(`/api/doi-soat?ngay=${HOM_NAY}`).expect(200);
    const heThong = (xem as DoiSoatNgay).tien_mat_he_thong;
    await leTan.post('/api/doi-soat').send({ ngay: HOM_NAY, tien_mat_dem: heThong + 10000 }).expect(422);
    const { body } = await leTan
      .post('/api/doi-soat')
      .send({ ngay: HOM_NAY, tien_mat_dem: heThong + 10000, ghi_chu: 'KT2 thừa tiền' })
      .expect(201);
    expect((body as DoiSoatNgay).da_doi_soat).toMatchObject({ chenh_lech: 10000, tien_mat_he_thong: heThong });
    // Đếm lại cùng ngày → cập nhật, không tạo bản thứ hai
    const lai = await leTan.post('/api/doi-soat').send({ ngay: HOM_NAY, tien_mat_dem: heThong }).expect(201);
    expect((lai.body as DoiSoatNgay).da_doi_soat?.chenh_lech).toBe(0);
    await leTan.post('/api/doi-soat').send({ ngay: NGAY_A, tien_mat_dem: 0 }).expect(422);
  });
});

describe('Số hóa hồ sơ giấy (UC10)', () => {
  let bnId: number;
  const PNG = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
    'base64',
  );

  it('thiếu ngày khám cuối → 400; đủ → bệnh nhân đánh dấu số hóa', async () => {
    const bn = { ho_ten: 'Lý Thị KT2', nam_sinh: 1970, so_dien_thoai: '0900000223' };
    await leTan.post('/api/benh-nhan/so-hoa').send(bn).expect(400);
    const { body } = await leTan
      .post('/api/benh-nhan/so-hoa')
      .send({ ...bn, ngay_kham_cuoi_ho_so_giay: '2023-05-10' })
      .expect(201);
    expect(body).toMatchObject({ so_hoa_tu_ho_so_giay: true, ngay_kham_cuoi_ho_so_giay: '2023-05-10', co_anh_scan: false });
    bnId = body.id;
    const tk = (await leTan.get('/api/benh-nhan/so-hoa/thong-ke').expect(200)).body;
    expect(tk.gan_day[0].id).toBe(bnId);
  });

  it('ảnh scan: file không phải ảnh → 400; PNG → lưu và xem được', async () => {
    await leTan.post(`/api/benh-nhan/${bnId}/anh-scan`).attach('file', Buffer.from('<script>'), 'a.png').expect(400);
    await bacSi.post(`/api/benh-nhan/${bnId}/anh-scan`).attach('file', PNG, 'scan.png').expect(403);
    const { body } = await leTan.post(`/api/benh-nhan/${bnId}/anh-scan`).attach('file', PNG, 'scan.png').expect(200);
    expect(body.co_anh_scan).toBe(true);
    const anh = await bacSi.get(`/api/benh-nhan/${bnId}/anh-scan`).expect(200);
    expect(anh.headers['content-type']).toBe('image/png');
    expect(anh.headers['x-content-type-options']).toBe('nosniff');
  });
});

describe('Nhân viên & tài khoản (UC30)', () => {
  let nvId: number;

  it('chỉ Quản lý quản lý nhân viên', async () => {
    await leTan.get('/api/nhan-vien').expect(403);
  });

  it('tạo nhân viên + tài khoản → đăng nhập được; mật khẩu yếu → 400', async () => {
    const nv = (await quanLy.post('/api/nhan-vien').send({ ho_ten: 'LT KT2 Mới', vai_tro: 'le_tan' }).expect(201)).body as NhanVien;
    nvId = nv.id;
    expect(nv.tai_khoan).toBeNull();
    await quanLy.post(`/api/nhan-vien/${nvId}/tai-khoan`).send({ ten_dang_nhap: 'kt2.moi', mat_khau: 'abc' }).expect(400);
    await quanLy.post(`/api/nhan-vien/${nvId}/tai-khoan`).send({ ten_dang_nhap: 'kt2.moi', mat_khau: 'MatKhau2026' }).expect(201);
    await quanLy.post(`/api/nhan-vien/${nvId}/tai-khoan`).send({ ten_dang_nhap: 'kt2.moi2', mat_khau: 'MatKhau2026' }).expect(409);
    await dangNhap('kt2.moi', 'MatKhau2026');
  });

  it('khóa tài khoản có hiệu lực ngay với phiên đang mở', async () => {
    const phien = await dangNhap('kt2.moi', 'MatKhau2026');
    await phien.get('/api/auth/toi').expect(200);
    await quanLy.patch(`/api/nhan-vien/${nvId}/tai-khoan`).send({ bi_khoa: true }).expect(200);
    await phien.get('/api/danh-muc').expect(401);
    await quanLy.patch(`/api/nhan-vien/${nvId}/tai-khoan`).send({ bi_khoa: false }).expect(200);
    await phien.get('/api/danh-muc').expect(200);
  });

  it('đổi vai trò có hiệu lực ngay (lễ tân → bác sĩ mất quyền thu ngân)', async () => {
    const phien = await dangNhap('kt2.moi', 'MatKhau2026');
    await phien.get('/api/hoa-don/cho-lap').expect(200);
    await quanLy.patch(`/api/nhan-vien/${nvId}`).send({ ho_ten: 'LT KT2 Mới', vai_tro: 'bac_si' }).expect(200);
    await phien.get('/api/hoa-don/cho-lap').expect(403);
  });

  it('không tự khóa mình; không cho nghỉ bác sĩ còn lịch hẹn', async () => {
    await quanLy.patch(`/api/nhan-vien/${ids.ql}/tai-khoan`).send({ bi_khoa: true }).expect(422);
    const { body } = await quanLy
      .patch(`/api/nhan-vien/${ids.bs}`)
      .send({ ho_ten: 'BS KT2', vai_tro: 'bac_si', dang_lam_viec: false })
      .expect(422);
    expect(body.message).toContain('lịch hẹn sắp tới');
  });

  it('không ngừng ghế còn lịch hẹn', async () => {
    await quanLy.patch(`/api/ghe/${ids.ghe}`).send({ ten: 'Ghế KT2', dang_hoat_dong: false }).expect(422);
  });
});
