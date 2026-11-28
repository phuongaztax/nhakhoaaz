// Thử khói giao diện: đăng nhập từng vai trò, mở mọi trang trong menu ở 1366px và 390px,
// ghi lỗi console / lỗi trang / API ≥ 500 / tràn ngang trên điện thoại, chụp ảnh từng trang.
//
// Cách chạy (playwright-core cài ở thư mục tạm, KHÔNG cài vào repo):
//   node thu-giao-dien.mjs <BASE_URL> <THU_MUC_ANH> [đường/dẫn/them ...]
//   BASE_URL mặc định http://localhost:3100 (web test → API :4001 → NhaKhoaAZ_test)
// Biến môi trường: TRINH_DUYET (đường dẫn msedge/chrome), MAT_KHAU (mặc định NhaKhoaAZ@2026)
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright-core';

const BASE = process.argv[2] ?? 'http://localhost:3100';
const OUT = process.argv[3] ?? './anh-thu';
const THEM = process.argv.slice(4);
const MK = process.env.MAT_KHAU ?? 'NhaKhoaAZ@2026';
const TRINH_DUYET =
  process.env.TRINH_DUYET ?? 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
mkdirSync(OUT, { recursive: true });

const VAI_TRO = [
  { ten: 'letan.em', trang: ['/lich-hen', '/nhac-lich', '/nhac-lich?the=tin', '/benh-nhan', '/benh-nhan/so-hoa', '/thu-ngan', '/thu-ngan?the=doi-soat'] },
  { ten: 'bs.an', trang: ['/kham', '/lich-hen', '/benh-nhan'] },
  {
    ten: 'quanly.hung',
    trang: ['/bao-cao', '/kho', '/kho?the=canh-bao', '/quan-tri?the=ca-truc', '/quan-tri?the=bang-gia', '/quan-tri?the=nhan-vien', '/quan-tri?the=ghe'],
  },
];

const loi = [];
const browser = await chromium.launch({ executablePath: TRINH_DUYET, headless: true });

async function trangMoi(viewport) {
  const ctx = await browser.newContext({ viewport, locale: 'vi-VN', timezoneId: 'Asia/Ho_Chi_Minh' });
  const page = await ctx.newPage();
  page.on('console', (m) => m.type() === 'error' && loi.push(`[console] ${page.url()} ${m.text()}`));
  page.on('pageerror', (e) => loi.push(`[pageerror] ${page.url()} ${e.message}`));
  page.on('response', (r) => r.url().includes('/api/') && r.status() >= 500 && loi.push(`[api ${r.status()}] ${r.url()}`));
  return { ctx, page };
}

try {
  for (const vt of VAI_TRO) {
    const { ctx, page } = await trangMoi({ width: 1366, height: 900 });
    await page.goto(`${BASE}/dang-nhap`);
    await page.getByLabel('Tên đăng nhập').fill(vt.ten);
    await page.getByLabel('Mật khẩu').fill(MK);
    await page.getByRole('button', { name: 'Đăng nhập' }).click();
    await page.waitForURL((u) => !u.pathname.startsWith('/dang-nhap'), { timeout: 15000 });
    console.log(`▶ ${vt.ten}`);

    const dt = await trangMoi({ width: 390, height: 844 });
    await dt.ctx.addCookies(await ctx.cookies());

    for (const duong of [...vt.trang, ...THEM]) {
      const ten = `${vt.ten}${duong}`.replace(/[^\w.-]+/g, '_');
      await page.goto(BASE + duong);
      await page.waitForLoadState('networkidle');
      const coLoi = await page.getByRole('alert').filter({ hasText: /Lỗi|không/i }).count();
      if (coLoi) loi.push(`[khung lỗi] ${duong}: ${(await page.getByRole('alert').allInnerTexts()).join(' | ')}`);
      await page.screenshot({ path: `${OUT}/${ten}.png` });

      await dt.page.goto(BASE + duong);
      await dt.page.waitForLoadState('networkidle');
      const [sw, w] = await dt.page.evaluate(() => [document.documentElement.scrollWidth, window.innerWidth]);
      if (sw > w) loi.push(`[tràn ngang 390px] ${duong}: ${sw}px`);
      await dt.page.screenshot({ path: `${OUT}/${ten}-mobile.png`, fullPage: true });
      console.log(`  ${duong}  ${sw > w ? `❌ tràn ${sw}px` : 'OK'}`);
    }
    await dt.ctx.close();
    await ctx.close();
  }
} catch (e) {
  loi.push(`[script] ${e.message.split('\n')[0]}`);
} finally {
  await browser.close();
  writeFileSync(`${OUT}/loi.json`, JSON.stringify(loi, null, 2));
  console.log(loi.length ? `\n❌ ${loi.length} lỗi:\n  ${loi.join('\n  ')}` : '\n✅ Không có lỗi');
  process.exitCode = loi.length ? 1 : 0;
}
