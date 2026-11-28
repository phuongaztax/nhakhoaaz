import { type INestApplication, StandardSchemaValidationPipe } from '@nestjs/common';
import cookieParser from 'cookie-parser';
import { LoiFilter, taoLoiKiemTra } from './common/loi.filter.js';

/** Cấu hình dùng chung cho server thật (main.ts) và test e2e */
export function cauHinhApp(app: INestApplication): INestApplication {
  app.setGlobalPrefix('api');
  app.use(cookieParser());
  app.useGlobalPipes(new StandardSchemaValidationPipe({ exceptionFactory: taoLoiKiemTra }));
  app.useGlobalFilters(new LoiFilter());
  app.enableCors({ origin: process.env.WEB_ORIGIN ?? 'http://localhost:3000', credentials: true });
  return app;
}
