import { describe, expect, it } from 'vitest';
import { canonicalizeNumericString } from './canonicalizeNumericString.js';
import { normalizeV1 } from './normalizeV1.js';

describe('Chuẩn hóa chuỗi Blind Index v1 (normalize_v1)', () => {
  it('TC-957: đồng nhất NFC, NFD, chữ đ/Đ, ký tự full-width và zero-width', () => {
    const nfc = 'Đường Huyết ５mg';
    const nfd = nfc.normalize('NFD');
    const noisy = ' \u200BĐường\t  Huyết\u00AD\n\u200C ５mg\uFEFF ';

    expect(normalizeV1(nfc)).toBe('duong huyet 5mg');
    expect(normalizeV1(nfd)).toBe('duong huyet 5mg');
    expect(normalizeV1(noisy)).toBe('duong huyet 5mg');
  });

  it('TC-957: giữ đồng nhất tiếng Việt có dấu phụ ă, â, ê, ô, ơ, ư và dấu thanh', () => {
    expect(normalizeV1('Ước Mơ Ấm Áp — ĂN ĐỦ')).toBe('uoc mo am ap — an du');
    expect(normalizeV1('  Amlodipin   5MG ')).toBe('amlodipin 5mg');
    expect(normalizeV1('\u200B\u200D\uFEFF')).toBe('');
  });
});

describe('Chuẩn hóa chuỗi số học trước khi mã hóa', () => {
  it('chuẩn hóa số 0 thừa và -0 về dạng tối giản nhất quán', () => {
    expect(canonicalizeNumericString('005.500')).toBe('5.5');
    expect(canonicalizeNumericString('10.00')).toBe('10');
    expect(canonicalizeNumericString('-0.00')).toBe('0');
    expect(canonicalizeNumericString(-12.34)).toBe('-12.34');
    expect(canonicalizeNumericString('000')).toBe('0');
    expect(() => canonicalizeNumericString('1e-3')).toThrow(RangeError);
    expect(() => canonicalizeNumericString('abc')).toThrow(RangeError);
  });
});
