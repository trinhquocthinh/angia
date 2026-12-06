import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ProfileMetricsStrip } from './ProfileMetricsStrip';

afterEach(() => vi.useRealTimers());

describe('Page C & BR-033 — dải tóm tắt chỉ số đầu trang chi tiết hồ sơ', () => {
  it('thành viên từ 60 tuổi hiện dải 4 cột gồm chiều cao, cân nặng, huyết áp và đường huyết gần nhất', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-06T03:00:00Z'));
    const html = renderToStaticMarkup(
      <ProfileMetricsStrip
        birthYear={1956}
        heightCm={164}
        weightKg={59}
        latestBloodPressure={{
          systolic: 128,
          diastolic: 82,
          pulse: 72,
          measuredOn: '2026-12-06',
          measuredTime: '08:15',
        }}
        latestBloodGlucose={{
          value: 5.8,
          unit: 'mmol/L',
          measuredOn: '2026-12-06',
          measuredTime: '07:40',
        }}
      />,
    );
    expect(html).toContain('profile-summary-strip-4');
    expect(html).toContain('164');
    expect(html).toContain('cm');
    expect(html).toContain('59');
    expect(html).toContain('kg');
    expect(html).toContain('/images/documents/doc-monitor.svg');
    expect(html).toContain('128/82');
    expect(html).toContain('Mạch 72 lần/phút');
    expect(html).toContain('/images/profile-sections/metric-glucose.svg');
    expect(html).toContain('5,8');
    expect(html).toContain('mmol/L');
    expect(html).not.toMatch(/\bBMI\b|bình thường|bất thường/i);
  });

  it('thành viên dưới 60 tuổi chỉ hiện dải 2 cột Chiều cao và Cân nặng', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-06T03:00:00Z'));
    const html = renderToStaticMarkup(
      <ProfileMetricsStrip
        birthYear={1982}
        heightCm={170}
        weightKg={66}
        latestBloodPressure={null}
        latestBloodGlucose={null}
      />,
    );
    expect(html).toContain('profile-summary-strip-2');
    expect(html).toContain('170');
    expect(html).toContain('66');
    expect(html).not.toContain('Huyết áp gần nhất');
    expect(html).not.toContain('Đường huyết gần nhất');
    expect(html).not.toMatch(/\bBMI\b|bình thường|bất thường/i);
  });
});
