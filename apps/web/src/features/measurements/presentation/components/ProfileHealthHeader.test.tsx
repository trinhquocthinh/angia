import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import type { ProfileListItem, ProfileSession } from '@src/features/profiles/application/ports';
import { ProfileHealthHeader } from './ProfileHealthHeader';

vi.mock('@tanstack/react-router', () => ({
  Link: ({ children, to, params }: { children: ReactNode; to: string; params?: { profileId?: string } }) => {
    const href = params?.profileId ? to.replace('$profileId', params.profileId) : to;
    return <a href={href}>{children}</a>;
  },
}));

const session: ProfileSession = {
  account: { id: 'acc-1', displayName: 'Minh Anh', isSystemAdmin: false, healthProfileId: null },
  family: { id: 'fam-1', name: 'Nhà An', isOwner: true },
  role: 'main',
  csrfToken: 'csrf',
  authMethod: 'local',
  hasLocalCredential: true,
  onboardingCompletedAt: '2026-11-01T00:00:00.000Z',
  emailStatus: { email: null, emailVerified: false, pendingEmail: null },
  features: { redactionSuggestions: false, localEnrollmentEnabled: false },
};

const adultProfile: ProfileListItem = {
  id: 'p-lan',
  familyId: 'fam-1',
  displayName: 'Mẹ Ngọc Lan',
  birthYear: 1961,
  heightCm: 158,
  weightKg: 54,
  vitalsEnabled: null,
  consentStatus: 'confirmed',
  consentSource: 'main_attested',
  consentBasis: 'guardian',
  consentRespondentName: 'Minh Anh',
  consentConfirmedAt: '2026-01-01T00:00:00Z',
  consentConfirmedBy: 'acc-1',
  consentConfirmedByName: 'Minh Anh',
  consentAction: null,
  hasLinkedAccount: false,
  createdAt: '2026-01-01T00:00:00Z',
  latestBloodPressure: {
    systolic: 125,
    diastolic: 80,
    pulse: 72,
    measuredOn: '2026-12-10',
    measuredTime: '08:00',
  },
  latestBloodGlucose: {
    value: 5.6,
    unit: 'mmol/L',
    measuredOn: '2026-12-10',
    measuredTime: '07:30',
  },
};

describe('ProfileHealthHeader — gộp chỉ số dưới tên hồ sơ và chuẩn hóa URL (SPEC-081, BR-033, BR-049)', () => {
  it('hiển thị đầy đủ Chiều cao, Cân nặng, Huyết áp, Đường huyết (dd/MM) cho hồ sơ người lớn và trỏ tab Sức khỏe về /profiles/:id/health', () => {
    const html = renderToStaticMarkup(
      <ProfileHealthHeader profile={adultProfile} session={session} active="documents" />,
    );
    expect(html).toContain('href="/profiles"');
    expect(html).toContain('href="/profiles/p-lan/health"');
    expect(html).toContain('Chiều cao:');
    expect(html).toContain('158 cm');
    expect(html).toContain('Cân nặng:');
    expect(html).toContain('54 kg');
    expect(html).toContain('Huyết áp:');
    expect(html).toContain('125/80 mmHg (10/12)');
    expect(html).toContain('Đường huyết:');
    expect(html).toContain('5,6 mmol/L (10/12)');
  });

  it('BR-049: hồ sơ trẻ < 16 tuổi chưa bật số đo chỉ hiện Chiều cao và Cân nặng, ẩn Huyết áp và Đường huyết', () => {
    const childProfile: ProfileListItem = {
      ...adultProfile,
      id: 'p-an',
      displayName: 'Bé An',
      birthYear: 2020,
      heightCm: null,
      weightKg: null,
      vitalsEnabled: null,
    };
    const html = renderToStaticMarkup(
      <ProfileHealthHeader profile={childProfile} session={session} active="medications" />,
    );
    expect(html).toContain('Chiều cao:');
    expect(html).toContain('Chưa ghi');
    expect(html).toContain('Cân nặng:');
    expect(html).not.toContain('Huyết áp:');
    expect(html).not.toContain('Đường huyết:');
    expect(html).not.toContain('/profiles/p-an/health');
  });
});
