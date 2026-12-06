import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ProfileListItem } from '../../application/ports';
import { ProfileCardMetrics } from './ProfileCardMetrics';

vi.mock('@tanstack/react-router', () => ({
  Link: ({ to, params, children }: { to: string; params: { profileId: string }; children: ReactNode }) => (
    <a href={to.replace('$profileId', params.profileId)}>{children}</a>
  ),
}));

const base: ProfileListItem = {
  id: 'p1',
  familyId: 'f1',
  displayName: 'Ông Nguyễn Văn Cả',
  birthYear: 1956,
  heightCm: 164,
  weightKg: 59,
  vitalsEnabled: null,
  consentConfirmedAt: '2026-12-05T16:06:00Z',
  consentConfirmedBy: 'a1',
  consentBasis: 'self',
  consentStatus: 'confirmed',
  consentSource: 'main_attested',
  consentRespondentName: 'Ông Nguyễn Văn Cả',
  createdAt: '2026-12-05T16:06:00Z',
  latestBloodPressure: {
    systolic: 128,
    diastolic: 82,
    pulse: 72,
    measuredOn: '2026-12-06',
    measuredTime: '08:15',
  },
  latestBloodGlucose: {
    value: 5.8,
    unit: 'mmol/L',
    measuredOn: '2026-12-06',
    measuredTime: '07:40',
  },
  consentAction: null,
  hasLinkedAccount: false,
  consentConfirmedByName: 'Nguyễn Văn An',
};

afterEach(() => vi.useRealTimers());

describe('Page C & BR-033 — tầng sổ chỉ số trên thẻ hồ sơ', () => {
  it('hiển thị chiều cao, cân nặng, huyết áp và đường huyết gần nhất với đúng icon mockup', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-06T03:00:00Z'));
    const html = renderToStaticMarkup(<ProfileCardMetrics profile={base} />);
    expect(html).toContain('Cao · Nặng');
    expect(html).toContain('164 cm · 59 kg');
    expect(html).toContain('/images/documents/doc-monitor.svg');
    expect(html).toContain('128/82 mmHg');
    expect(html).toContain('08:15, 06/12');
    expect(html).toContain('/images/profile-sections/metric-glucose.svg');
    expect(html).toContain('5,8 mmol/L');
    expect(html).toContain('07:40, 06/12');
    expect(html).not.toMatch(/\bBMI\b|bình thường|bất thường/i);
  });

  it('khi chưa ghi chiều cao/cân nặng hiện nút liên kết + Thêm (không dùng button)', () => {
    const html = renderToStaticMarkup(
      <ProfileCardMetrics
        profile={{
          ...base,
          heightCm: null,
          weightKg: null,
          latestBloodPressure: null,
          latestBloodGlucose: null,
        }}
      />,
    );
    expect(html).toContain('Cao · Nặng');
    expect(html).toContain('+ Thêm');
    expect(html).toContain('href="/profiles/p1"');
    expect(html).not.toContain('<button');
  });

  it('ẩn tầng chỉ số khi hồ sơ chưa đồng thuận', () => {
    expect(renderToStaticMarkup(<ProfileCardMetrics profile={{ ...base, consentStatus: 'pending' }} />)).toBe(
      '',
    );
  });
});
