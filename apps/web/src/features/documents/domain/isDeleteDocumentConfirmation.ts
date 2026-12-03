/** Chấp nhận cả hai cách đặt dấu XOÁ và XÓA (sau khi chuẩn hoá Unicode NFC). */
export function isDeleteDocumentConfirmation(value: string): boolean {
  const normalized = value.normalize('NFC');
  return normalized === 'XOÁ' || normalized === 'XÓA';
}
