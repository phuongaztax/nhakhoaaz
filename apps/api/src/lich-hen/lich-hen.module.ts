import { Body, Controller, Get, HttpCode, Module, Param, Patch, Post, Query } from '@nestjs/common';
import {
  id,
  khungTrongSchema,
  type KhungTrong,
  type LichHen,
  lichHenDoiSchema,
  type LichHenDoiInput,
  lichHenHuySchema,
  type LichHenHuyInput,
  lichHenTaoSchema,
  type LichHenTaoInput,
  type LichNgay,
  ngaySchema,
} from '@nhakhoa/shared';
import { ChoPhep, NguoiDungHienTai, type NguoiDungPhien } from '../common/xac-thuc.js';
import { LichHenService } from './lich-hen.service.js';

@Controller('lich-hen')
export class LichHenController {
  constructor(private readonly service: LichHenService) {}

  /** Lịch của một ngày (mọi vai trò xem được) */
  @Get()
  lichNgay(@Query({ schema: ngaySchema }) q: { ngay: string }): Promise<LichNgay> {
    return this.service.lichNgay(q.ngay);
  }

  /** UC01 */
  @Get('khung-trong')
  khungTrong(
    @Query({ schema: khungTrongSchema }) q: { ngay: string; bac_si_id?: number; benh_nhan_id?: number },
  ): Promise<KhungTrong[]> {
    return this.service.khungTrong(q.ngay, q.bac_si_id, q.benh_nhan_id);
  }

  @Get(':id')
  layMot(@Param('id', { schema: id }) lichId: number): Promise<LichHen> {
    return this.service.layMot(lichId);
  }

  /** UC02 / UC17 */
  @ChoPhep('le_tan', 'bac_si')
  @Post()
  tao(
    @Body({ schema: lichHenTaoSchema }) body: LichHenTaoInput,
    @NguoiDungHienTai() nd: NguoiDungPhien,
  ): Promise<LichHen> {
    return this.service.tao(body, nd);
  }

  /** UC03 */
  @ChoPhep('le_tan')
  @Patch(':id')
  doi(
    @Param('id', { schema: id }) lichId: number,
    @Body({ schema: lichHenDoiSchema }) body: LichHenDoiInput,
  ): Promise<LichHen> {
    return this.service.doi(lichId, body);
  }

  /** UC04 */
  @ChoPhep('le_tan')
  @Post(':id/huy')
  @HttpCode(200)
  huy(
    @Param('id', { schema: id }) lichId: number,
    @Body({ schema: lichHenHuySchema }) body: LichHenHuyInput,
    @NguoiDungHienTai() nd: NguoiDungPhien,
  ): Promise<LichHen> {
    return this.service.huy(lichId, body, nd);
  }

  /** UC09 */
  @ChoPhep('le_tan')
  @Post(':id/tiep-don')
  @HttpCode(200)
  tiepDon(@Param('id', { schema: id }) lichId: number): Promise<LichHen> {
    return this.service.tiepDon(lichId);
  }

  @ChoPhep('le_tan')
  @Post(':id/khong-den')
  @HttpCode(200)
  khongDen(@Param('id', { schema: id }) lichId: number): Promise<LichHen> {
    return this.service.khongDen(lichId);
  }
}

@Module({ controllers: [LichHenController], providers: [LichHenService], exports: [LichHenService] })
export class LichHenModule {}
