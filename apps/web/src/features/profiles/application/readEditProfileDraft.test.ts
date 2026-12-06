import { describe, expect, it } from 'vitest';
import { readEditProfileDraft } from './readEditProfileDraft';
describe('TC-449 — dữ liệu sửa năm sinh, chỉ số cơ thể và theo dõi số đo', () => {
  it.each(['', '  ', '1899', '2027', '2020.5', 'abc'])('năm %s không tạo payload lưu', (year) => {
    expect(readEditProfileDraft(year, true, 2026)).toEqual({
      body: null,
      error: 'Nhập năm sinh từ 1900 đến năm nay.',
      heightError: null,
      weightError: null,
    });
  });
  it.each([
    ['2020', true],
    ['2020', false],
    ['1900', false],
    ['2026', true],
  ] as const)('năm %s, lựa chọn %s gửi đúng payload khi chưa sửa chỉ số cơ thể', (year, enabled) => {
    expect(readEditProfileDraft(year, enabled, 2026)).toEqual({
      body: { birthYear: Number(year), vitalsEnabled: enabled },
      error: null,
      heightError: null,
      weightError: null,
    });
  });
  it('BR-090 — hồ sơ đã đồng thuận gửi chiều cao, cân nặng hoặc null để xóa', () => {
    expect(readEditProfileDraft('1982', false, 2026, { heightCm: '170,5', weightKg: '' })).toEqual({
      body: { birthYear: 1982, vitalsEnabled: false, heightCm: 170.5, weightKg: null },
      error: null,
      heightError: null,
      weightError: null,
    });
    const invalid = readEditProfileDraft('1982', false, 2026, { heightCm: '20', weightKg: '350' });
    expect(invalid.body).toBeNull();
    expect(invalid.heightError).toBeTruthy();
    expect(invalid.weightError).toBeTruthy();
  });
});
