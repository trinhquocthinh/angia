import { describe, expect, it } from 'vitest';
import { formatBodyMetricsText, formatMeasurementStamp, formatMetricNumber } from './formatProfileMetrics';

describe('BR-033 — định dạng trung tính chỉ số hồ sơ và lần đo gần nhất', () => {
  it('định dạng số theo chuẩn tiếng Việt, không kèm BMI hay đánh giá', () => {
    expect(formatMetricNumber(170)).toBe('170');
    expect(formatMetricNumber(5.8)).toBe('5,8');
    expect(formatBodyMetricsText(170, 66)).toBe('170 cm · 66 kg');
    expect(formatBodyMetricsText(164.5, null)).toBe('164,5 cm');
    expect(formatBodyMetricsText(null, 53.5)).toBe('53,5 kg');
    expect(formatBodyMetricsText(null, null)).toBeNull();
  });

  it('API cũ chưa trả trường chiều cao/cân nặng thì coi như trống, không hiện NaN', () => {
    expect(formatBodyMetricsText(undefined as unknown as null, undefined as unknown as null)).toBeNull();
  });

  it('định dạng thời điểm đo giữ ngày lịch, rút gọn năm hiện tại và hiện đủ năm cũ', () => {
    expect(formatMeasurementStamp('2026-12-06', '08:15', 2026)).toBe('08:15, 06/12');
    expect(formatMeasurementStamp('2026-12-06', null, 2026)).toBe('06/12');
    expect(formatMeasurementStamp('2025-11-20', '07:40', 2026)).toBe('07:40, 20/11/2025');
  });
});
