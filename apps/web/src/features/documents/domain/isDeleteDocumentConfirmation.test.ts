import { describe, expect, it } from 'vitest';
import { isDeleteDocumentConfirmation } from './isDeleteDocumentConfirmation';

describe('isDeleteDocumentConfirmation', () => {
  it('chấp nhận cả XOÁ và XÓA ở cả hai chuẩn Unicode NFC và NFD', () => {
    expect(isDeleteDocumentConfirmation('XOÁ')).toBe(true);
    expect(isDeleteDocumentConfirmation('XÓA')).toBe(true);
    expect(isDeleteDocumentConfirmation('XOA\u0301')).toBe(true);
    expect(isDeleteDocumentConfirmation('XO\u0301A')).toBe(true);
  });

  it('từ chối chữ thường, thiếu dấu hoặc dư khoảng trắng', () => {
    for (const value of ['', 'xoa', 'XOA', 'xoá', 'xóa', ' XOÁ', 'XOÁ ', ' XÓA ']) {
      expect(isDeleteDocumentConfirmation(value)).toBe(false);
    }
  });
});
