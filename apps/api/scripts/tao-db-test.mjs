// Tạo lại database kiểm thử NhaKhoaAZ_test bằng cách sao chép NhaKhoaAZ (CREATE DATABASE ... TEMPLATE).
// Test e2e chạy trên bản sao này nên không bao giờ đụng dữ liệu đang dùng.
// PostgreSQL chỉ sao chép được khi không ai đang kết nối NhaKhoaAZ → script ngắt các kết nối đó
// (API đang chạy dev sẽ tự kết nối lại).
//
// Nguồn sao chép: DATABASE_URL_LOCAL (Docker trên máy) nếu có, không thì DATABASE_URL.
// Khi API dùng DB cloud (Neon) thì đặt DATABASE_URL_LOCAL → test không bao giờ tạo/xóa DB trên cloud.
import pg from 'pg';

const nguon = new URL(process.env.DATABASE_URL_LOCAL || process.env.DATABASE_URL);
const dich = new URL(process.env.DATABASE_URL_TEST);
const tenNguon = decodeURIComponent(nguon.pathname.slice(1));
const tenDich = decodeURIComponent(dich.pathname.slice(1));
if (!tenDich.endsWith('_test')) {
  throw new Error(`DATABASE_URL_TEST phải trỏ tới database có tên kết thúc bằng _test (đang là "${tenDich}")`);
}
if (nguon.host !== dich.host) {
  throw new Error('Nguồn và DB test phải cùng một server (đặt DATABASE_URL_LOCAL trỏ tới PostgreSQL Docker trên máy)');
}

const quanTri = new URL(nguon);
quanTri.pathname = '/postgres';
const client = new pg.Client({ connectionString: quanTri.toString() });
await client.connect();
const q = (s) => `"${s.replaceAll('"', '""')}"`;
try {
  const { rowCount } = await client.query(
    'SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = $1 AND pid <> pg_backend_pid()',
    [tenNguon],
  );
  if (rowCount) console.log(`Đã ngắt ${rowCount} kết nối tới ${tenNguon}`);
  await client.query(`DROP DATABASE IF EXISTS ${q(tenDich)} WITH (FORCE)`);
  await client.query(`CREATE DATABASE ${q(tenDich)} TEMPLATE ${q(tenNguon)}`);
  console.log(`Đã tạo ${tenDich} từ ${tenNguon}`);
} finally {
  await client.end();
}
