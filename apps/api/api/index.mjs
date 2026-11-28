// Hàm Vercel chạy API NestJS (bản đã build ở dist/ bằng `nest build`).
// Chạy trên máy vẫn dùng src/main.ts (`npm run dev`); file này chỉ dùng khi deploy lên Vercel.
// Mọi đường dẫn được vercel.json chuyển về đây, giữ nguyên URL gốc (/api/...).
import { NestFactory } from '@nestjs/core';
import { AppModule } from '../dist/app.module.js';
import { cauHinhApp } from '../dist/cau-hinh-app.js';

// Khởi tạo một lần cho mỗi instance (Fluid compute dùng lại instance giữa các request)
const sanSang = (async () => {
  const app = cauHinhApp(await NestFactory.create(AppModule, { logger: ['error', 'warn'] }));
  await app.init();
  return app.getHttpAdapter().getInstance();
})();

export default async function handler(req, res) {
  const server = await sanSang;
  server(req, res);
}
