import { Global, Inject, Module, type OnApplicationShutdown } from '@nestjs/common';
import { Kysely, PostgresDialect } from 'kysely';
import pg from 'pg';
import type { DB } from './db.types.js';

export const KYSELY = Symbol('KYSELY');
export type Db = Kysely<DB>;

// ---------------------------------------------------------------------
// Chuyển kiểu PostgreSQL → JS cho khớp db.types.ts (.kysely-codegenrc.json):
//   int8 (count, id)   → number   (id < 2^53, an toàn)
//   numeric (tiền)     → number   (VNĐ, số nguyên, < 2^53)
//   date               → 'YYYY-MM-DD' (không qua Date để tránh lệch múi giờ)
//   timestamptz        → chuỗi ISO
// ---------------------------------------------------------------------
const { types } = pg;
types.setTypeParser(types.builtins.INT8, (v) => Number(v));
types.setTypeParser(types.builtins.NUMERIC, (v) => Number(v));
types.setTypeParser(types.builtins.DATE, (v) => v);
const docTimestamptz = types.getTypeParser(types.builtins.TIMESTAMPTZ);
types.setTypeParser(types.builtins.TIMESTAMPTZ, (v) => (docTimestamptz(v) as Date).toISOString());
const docTimestamp = types.getTypeParser(types.builtins.TIMESTAMP);
types.setTypeParser(types.builtins.TIMESTAMP, (v) => (docTimestamp(v) as Date).toISOString());

export function taoKysely(connectionString: string): Db {
  // Cổng pooler (PgBouncer, vd Neon "-pooler") không nhận tham số khởi động "options" →
  // khi đó dựa vào "ALTER DATABASE … SET timezone" đã đặt sẵn trên database.
  const quaPooler = new URL(connectionString).hostname.includes('-pooler');
  return new Kysely<DB>({
    dialect: new PostgresDialect({
      pool: new pg.Pool({
        connectionString,
        max: Number(process.env.DB_POOL_MAX ?? 10),
        // Bản sao NhaKhoaAZ_test không giữ "ALTER DATABASE SET timezone" → đặt ở kết nối
        ...(quaPooler ? {} : { options: '-c TimeZone=Asia/Ho_Chi_Minh' }),
        // DB cloud (Neon) tự ngủ khi rảnh → lần kết nối đầu có thể mất vài giây
        connectionTimeoutMillis: 15_000,
        idleTimeoutMillis: 30_000,
      }),
    }),
  });
}

@Global()
@Module({
  providers: [
    {
      provide: KYSELY,
      useFactory: () => {
        const url = process.env.DATABASE_URL;
        if (!url) throw new Error('Thiếu DATABASE_URL (xem apps/api/.env.example)');
        return taoKysely(url);
      },
    },
  ],
  exports: [KYSELY],
})
export class DatabaseModule implements OnApplicationShutdown {
  constructor(@Inject(KYSELY) private readonly db: Db) {}

  async onApplicationShutdown() {
    await this.db.destroy();
  }
}
