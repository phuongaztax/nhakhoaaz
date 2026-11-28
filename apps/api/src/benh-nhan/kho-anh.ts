// Nơi lưu ảnh scan hồ sơ giấy (UC10, QĐ-17):
//  - Trên Vercel (có BLOB_STORE_ID hoặc BLOB_READ_WRITE_TOKEN): Vercel Blob ở chế độ PRIVATE —
//    file không có URL công khai, chỉ API (sau khi kiểm tra đăng nhập) đọc và trả cho trình duyệt.
//  - Chạy trên máy: thư mục THU_MUC_TAI_LEN (mặc định ./uploads), như trước.
// Cột benh_nhan.anh_scan_url lưu "blob:<pathname>" hoặc tên file trong thư mục.
import { createReadStream } from 'node:fs';
import { access, mkdir, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { Readable } from 'node:stream';
import { del, get, put } from '@vercel/blob';

const TIEN_TO_BLOB = 'blob:';

export function dungBlob(): boolean {
  return Boolean(process.env.BLOB_STORE_ID || process.env.BLOB_READ_WRITE_TOKEN);
}

export function thuMucTaiLen(): string {
  return path.resolve(process.env.THU_MUC_TAI_LEN ?? 'uploads', 'scan');
}

/** Lưu file, trả về giá trị ghi vào anh_scan_url */
export async function luuAnh(ten: string, noiDung: Buffer, mime: string): Promise<string> {
  if (dungBlob()) {
    const b = await put(`scan/${ten}`, noiDung, { access: 'private', contentType: mime, addRandomSuffix: false });
    return `${TIEN_TO_BLOB}${b.pathname}`;
  }
  const thuMuc = thuMucTaiLen();
  await mkdir(thuMuc, { recursive: true });
  await writeFile(path.join(thuMuc, ten), noiDung);
  return ten;
}

export async function xoaAnh(giaTri: string): Promise<void> {
  if (giaTri.startsWith(TIEN_TO_BLOB)) {
    await del(giaTri.slice(TIEN_TO_BLOB.length)).catch(() => undefined);
    return;
  }
  await rm(path.join(thuMucTaiLen(), path.basename(giaTri)), { force: true });
}

/** Mở luồng đọc ảnh; null nếu không còn file */
export async function docAnh(giaTri: string): Promise<Readable | null> {
  if (giaTri.startsWith(TIEN_TO_BLOB)) {
    const kq = await get(giaTri.slice(TIEN_TO_BLOB.length), { access: 'private' });
    if (!kq || kq.statusCode !== 200 || !kq.stream) return null;
    return Readable.fromWeb(kq.stream as Parameters<typeof Readable.fromWeb>[0]);
  }
  const duongDan = path.join(thuMucTaiLen(), path.basename(giaTri));
  try {
    await access(duongDan);
  } catch {
    return null;
  }
  return createReadStream(duongDan);
}
