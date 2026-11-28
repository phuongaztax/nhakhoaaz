import { Body, Controller, Delete, Get, HttpCode, Module, Param, Patch, Post, Query } from '@nestjs/common';
import {
  dongDieuTriSchema,
  type DongDieuTriInput,
  donThuocSchema,
  type DonThuocInput,
  id,
  type LichHen,
  type LieuTrinh,
  lieuTrinhTaoSchema,
  type LieuTrinhTaoInput,
  ngaySchema,
  type PhieuChiTiet,
  phieuSuaSchema,
  type PhieuSuaInput,
  phieuTaoSchema,
  type VatTuSuDungInput,
  vatTuSuDungSchema,
  xoaTrongPhieuSchema,
} from '@nhakhoa/shared';
import { ChoPhep, NguoiDungHienTai, type NguoiDungPhien } from '../common/xac-thuc.js';
import { KhamService } from './kham.service.js';

@Controller()
export class KhamController {
  constructor(private readonly service: KhamService) {}

  @ChoPhep('bac_si')
  @Get('kham/hang-cho')
  hangCho(@Query({ schema: ngaySchema }) q: { ngay: string }, @NguoiDungHienTai() nd: NguoiDungPhien): Promise<LichHen[]> {
    return this.service.hangCho(q.ngay, nd);
  }

  @ChoPhep('bac_si')
  @Post('phieu')
  taoPhieu(
    @Body({ schema: phieuTaoSchema }) body: { lich_hen_id: number },
    @NguoiDungHienTai() nd: NguoiDungPhien,
  ): Promise<PhieuChiTiet> {
    return this.service.taoPhieu(body.lich_hen_id, nd);
  }

  /** UC11 — lễ tân cũng xem được để lập hóa đơn */
  @Get('phieu/:id')
  chiTiet(@Param('id', { schema: id }) phieuId: number): Promise<PhieuChiTiet> {
    return this.service.chiTiet(phieuId);
  }

  @ChoPhep('bac_si')
  @Patch('phieu/:id')
  sua(
    @Param('id', { schema: id }) phieuId: number,
    @Body({ schema: phieuSuaSchema }) body: PhieuSuaInput,
    @NguoiDungHienTai() nd: NguoiDungPhien,
  ): Promise<PhieuChiTiet> {
    return this.service.sua(phieuId, body, nd);
  }

  @ChoPhep('bac_si')
  @Post('phieu/:id/dong')
  themDong(
    @Param('id', { schema: id }) phieuId: number,
    @Body({ schema: dongDieuTriSchema }) body: DongDieuTriInput,
    @NguoiDungHienTai() nd: NguoiDungPhien,
  ): Promise<PhieuChiTiet> {
    return this.service.themDong(phieuId, body, nd);
  }

  @ChoPhep('bac_si')
  @Delete('phieu/:id/dong/:dongId')
  xoaDong(
    @Param('id', { schema: id }) phieuId: number,
    @Param('dongId', { schema: id }) dongId: number,
    @Query({ schema: xoaTrongPhieuSchema }) q: { ly_do_sua?: string },
    @NguoiDungHienTai() nd: NguoiDungPhien,
  ): Promise<PhieuChiTiet> {
    return this.service.xoaDong(phieuId, dongId, q.ly_do_sua, nd);
  }

  @ChoPhep('bac_si')
  @Post('phieu/:id/thuoc')
  themThuoc(
    @Param('id', { schema: id }) phieuId: number,
    @Body({ schema: donThuocSchema }) body: DonThuocInput,
    @NguoiDungHienTai() nd: NguoiDungPhien,
  ): Promise<PhieuChiTiet> {
    return this.service.themThuoc(phieuId, body, nd);
  }

  @ChoPhep('bac_si')
  @Delete('phieu/:id/thuoc/:thuocId')
  xoaThuoc(
    @Param('id', { schema: id }) phieuId: number,
    @Param('thuocId', { schema: id }) thuocId: number,
    @Query({ schema: xoaTrongPhieuSchema }) q: { ly_do_sua?: string },
    @NguoiDungHienTai() nd: NguoiDungPhien,
  ): Promise<PhieuChiTiet> {
    return this.service.xoaThuoc(phieuId, thuocId, q.ly_do_sua, nd);
  }

  @ChoPhep('bac_si')
  @Post('phieu/:id/vat-tu')
  themVatTu(
    @Param('id', { schema: id }) phieuId: number,
    @Body({ schema: vatTuSuDungSchema }) body: VatTuSuDungInput,
    @NguoiDungHienTai() nd: NguoiDungPhien,
  ): Promise<PhieuChiTiet> {
    return this.service.themVatTu(phieuId, body, nd);
  }

  @ChoPhep('bac_si')
  @Delete('phieu/:id/vat-tu/:vatTuId')
  xoaVatTu(
    @Param('id', { schema: id }) phieuId: number,
    @Param('vatTuId', { schema: id }) vatTuId: number,
    @Query({ schema: xoaTrongPhieuSchema }) q: { ly_do_sua?: string },
    @NguoiDungHienTai() nd: NguoiDungPhien,
  ): Promise<PhieuChiTiet> {
    return this.service.xoaVatTu(phieuId, vatTuId, q.ly_do_sua, nd);
  }

  @ChoPhep('bac_si')
  @Post('phieu/:id/hoan-tat')
  @HttpCode(200)
  hoanTat(@Param('id', { schema: id }) phieuId: number, @NguoiDungHienTai() nd: NguoiDungPhien): Promise<PhieuChiTiet> {
    return this.service.hoanTat(phieuId, nd);
  }

  @ChoPhep('bac_si')
  @Post('lieu-trinh')
  taoLieuTrinh(
    @Body({ schema: lieuTrinhTaoSchema }) body: LieuTrinhTaoInput,
    @NguoiDungHienTai() nd: NguoiDungPhien,
  ): Promise<LieuTrinh> {
    return this.service.taoLieuTrinh(body, nd);
  }
}

@Module({ controllers: [KhamController], providers: [KhamService] })
export class KhamModule {}
