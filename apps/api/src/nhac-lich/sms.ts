// Cổng gửi SMS (UC06). Đặc tả chưa chọn nhà cung cấp (GĐ-17) → mặc định KHÔNG có nhà cung cấp:
// hệ thống soạn sẵn tin, lễ tân tự nhắn rồi bấm "Đã nhắn" (trạng thái nhan_tay).
//
// Khi chọn được nhà cung cấp (eSMS, SpeedSMS…): viết một lớp implements NhaCungCapSms,
// rồi trả nó trong taoNhaCungCapSms() theo biến môi trường SMS_NHA_CUNG_CAP. Không cần đổi chỗ khác.

export interface KetQuaGuiSms {
  /** Mã tham chiếu của nhà cung cấp, lưu vào tin_nhan_sms.ma_tham_chieu_nha_cc */
  ma_tham_chieu: string;
}

export interface NhaCungCapSms {
  readonly ten: string;
  gui(soDienThoai: string, noiDung: string): Promise<KetQuaGuiSms>;
}

export const NHA_CUNG_CAP_SMS = Symbol('NHA_CUNG_CAP_SMS');

export function taoNhaCungCapSms(): NhaCungCapSms | null {
  const ten = process.env.SMS_NHA_CUNG_CAP?.trim();
  if (!ten) return null;
  throw new Error(`SMS_NHA_CUNG_CAP="${ten}" chưa được hỗ trợ — xem apps/api/src/nhac-lich/sms.ts`);
}
