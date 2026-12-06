import { describe, expect, it } from 'vitest';
import { readBodyMetricsDraft } from './readBodyMetricsDraft';

describe('BR-090 — kiểm tra chiều cao và cân nặng trên hồ sơ', () => {
  it('để trống trả về undefined ở chế độ tạo mới và null ở chế độ chỉnh sửa', () => {
    expect(readBodyMetricsDraft('', '', 'create')).toEqual({
      body: {},
      errors: {},
    });
    expect(readBodyMetricsDraft('  ', '  ', 'edit')).toEqual({
      body: { heightCm: null, weightKg: null },
      errors: {},
    });
  });

  it('chấp nhận biên hợp lệ và tối đa 1 chữ số thập phân (dấu phẩy hoặc dấu chấm)', () => {
    expect(readBodyMetricsDraft('30', '1', 'create')).toEqual({
      body: { heightCm: 30, weightKg: 1 },
      errors: {},
    });
    expect(readBodyMetricsDraft('250', '300', 'create')).toEqual({
      body: { heightCm: 250, weightKg: 300 },
      errors: {},
    });
    expect(readBodyMetricsDraft('164,5', '58.5', 'create')).toEqual({
      body: { heightCm: 164.5, weightKg: 58.5 },
      errors: {},
    });
  });

  it.each(['29.9', '250.1', '165.25', '-10', 'abc', '0'])('từ chối chiều cao không hợp lệ: %s', (height) => {
    const result = readBodyMetricsDraft(height, '60', 'create');
    expect(result.body).toBeNull();
    expect(result.errors.heightCm).toContain('30');
    expect(result.errors.heightCm).toContain('250');
  });

  it.each(['0.9', '300.1', '55.12', '-5', 'xyz', '0'])('từ chối cân nặng không hợp lệ: %s', (weight) => {
    const result = readBodyMetricsDraft('165', weight, 'create');
    expect(result.body).toBeNull();
    expect(result.errors.weightKg).toContain('1');
    expect(result.errors.weightKg).toContain('300');
  });
});
