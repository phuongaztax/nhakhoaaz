import { Controller, Get, Inject, Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { sql } from 'kysely';
import { AuthModule } from './auth/auth.module.js';
import { BangGiaModule } from './bang-gia/bang-gia.module.js';
import { BaoCaoModule } from './bao-cao/bao-cao.module.js';
import { BenhNhanModule } from './benh-nhan/benh-nhan.module.js';
import { CaTrucModule } from './ca-truc/ca-truc.module.js';
import { CongKhai, XacThucGuard } from './common/xac-thuc.js';
import { type Db, DatabaseModule, KYSELY } from './database/database.module.js';
import { DanhMucModule } from './danh-muc/danh-muc.module.js';
import { DoiSoatModule } from './doi-soat/doi-soat.module.js';
import { HoaDonModule } from './hoa-don/hoa-don.module.js';
import { KhamModule } from './kham/kham.module.js';
import { KhoModule } from './kho/kho.module.js';
import { LichHenModule } from './lich-hen/lich-hen.module.js';
import { NhacLichModule } from './nhac-lich/nhac-lich.module.js';
import { NhanVienModule } from './nhan-vien/nhan-vien.module.js';

@Controller('suc-khoe')
class SucKhoeController {
  constructor(@Inject(KYSELY) private readonly db: Db) {}

  @CongKhai()
  @Get()
  async kiemTra() {
    const { rows } = await sql<{ db: string; luc: string }>`select current_database() as db, now() as luc`.execute(
      this.db,
    );
    return { trang_thai: 'ok', ...rows[0] };
  }
}

@Module({
  imports: [
    DatabaseModule,
    AuthModule,
    DanhMucModule,
    BenhNhanModule,
    LichHenModule,
    KhamModule,
    HoaDonModule,
    BaoCaoModule,
    // Giai đoạn 2
    NhacLichModule,
    DoiSoatModule,
    CaTrucModule,
    BangGiaModule,
    KhoModule,
    NhanVienModule,
  ],
  controllers: [SucKhoeController],
  providers: [{ provide: APP_GUARD, useClass: XacThucGuard }],
})
export class AppModule {}
