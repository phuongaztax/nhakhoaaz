import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { existsSync } from 'node:fs';
import { AppModule } from './app.module.js';
import { cauHinhApp } from './cau-hinh-app.js';

// Đọc apps/api/.env khi chạy local (biến môi trường đặt sẵn được ưu tiên)
if (existsSync('.env')) process.loadEnvFile('.env');

async function bootstrap() {
  const app = cauHinhApp(await NestFactory.create(AppModule));
  app.enableShutdownHooks();
  const port = Number(process.env.PORT ?? 4000);
  await app.listen(port);
  new Logger('NhaKhoaAZ').log(`API chạy tại http://localhost:${port}/api`);
}
await bootstrap();
