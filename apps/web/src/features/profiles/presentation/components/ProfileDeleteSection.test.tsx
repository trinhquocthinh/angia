import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import type { ProfileListItem, ProfileSession } from '../../application/ports';
import { ProfileAgeAvatar } from './ProfileAgeAvatar';
import { ProfileDeleteSection } from './ProfileDeleteSection';
import { ProfileTabSkeleton } from './ProfileTabSkeleton';

vi.mock('../../infrastructure/createProfilesRepository', () => ({
  createProfilesRepository: () => ({}),
}));

const profile: ProfileListItem = {
  heightCm: null,
  weightKg: null,
  latestBloodPressure: null,
  latestBloodGlucose: null,
  id: 'p-1',
  familyId: 'f-1',
  displayName: 'Bà ngoại',
  birthYear: 1955,
  vitalsEnabled: null,
  consentConfirmedAt: '2026-10-01T00:00:00Z',
  consentConfirmedBy: 'u-1',
  consentBasis: 'self',
  createdAt: '2026-10-01T00:00:00Z',
  consentStatus: 'confirmed',
  consentSource: null,
  consentRespondentName: null,
  consentAction: null,
  hasLinkedAccount: false,
  consentConfirmedByName: null,
};

const session: ProfileSession = {
  account: { id: 'u-1', displayName: 'Chủ hộ', isSystemAdmin: false, healthProfileId: null },
  family: { id: 'f-1', name: 'Nhà An Gen', isOwner: true },
  role: 'main',
  csrfToken: 'csrf',
  authMethod: 'local',
  hasLocalCredential: true,
  emailStatus: { email: null, emailVerified: false, pendingEmail: null },
  onboardingCompletedAt: null,
  features: { redactionSuggestions: false, localEnrollmentEnabled: true },
};

describe('Phản hồi UI hồ sơ di động', () => {
  it('ProfileDeleteSection chỉ hiển thị một nút Xóa hồ sơ duy nhất', () => {
    const html = renderToStaticMarkup(<ProfileDeleteSection profile={profile} session={session} />);
    expect(html.match(/Xóa hồ sơ/g)?.length).toBe(2); // 1 aria-label trên section + 1 chữ trên nút duy nhất
    expect(html.match(/<button/g)?.length).toBe(1);
    expect(html).not.toContain('<h2');
  });

  it('ProfileAgeAvatar chế độ eager không dùng lazy để tránh chớp nháy khi chuyển tab', () => {
    const html = renderToStaticMarkup(
      <ProfileAgeAvatar displayName="Bà ngoại" birthYear={1955} size={68} eager />,
    );
    expect(html).toContain('decoding="sync"');
    expect(html).not.toContain('loading="lazy"');
  });

  it('ProfileTabSkeleton dựng khung xương có vùng trạng thái và chiều cao ổn định', () => {
    const html = renderToStaticMarkup(<ProfileTabSkeleton label="thuốc điều trị" withHeader />);
    expect(html).toContain('role="status"');
    expect(html).toContain('Đang tải thuốc điều trị…');
    expect(html).toContain('animate-pulse');
    expect(html).toContain('min-h-[360px]');
  });
});
