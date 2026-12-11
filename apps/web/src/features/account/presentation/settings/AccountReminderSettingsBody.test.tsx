import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import type { ProfileListItem, ProfileSession } from '@src/features/profiles/application/ports';
import { AccountReminderSettingsBody } from './AccountReminderSettingsBody';

vi.mock('@tanstack/react-router', () => ({
  Link: ({
    children,
    to,
    search,
  }: {
    children: ReactNode;
    to: string;
    search?: { view?: string; profileId?: string };
  }) => {
    const query = search?.view
      ? `?view=${search.view}`
      : search?.profileId
        ? `?profileId=${search.profileId}`
        : '';
    return <a href={`${to}${query}`}>{children}</a>;
  },
}));

const minorProfile: ProfileListItem = {
  heightCm: null,
  weightKg: null,
  latestBloodPressure: null,
  latestBloodGlucose: null,
  id: 'profile-an',
  familyId: 'fam-1',
  displayName: 'Bé An',
  birthYear: 2020,
  vitalsEnabled: null,
  consentConfirmedAt: '2026-01-01T00:00:00Z',
  consentConfirmedBy: 'acc-lan',
  consentBasis: 'guardian',
  consentStatus: 'confirmed',
  consentSource: 'main_attested',
  consentRespondentName: 'Mẹ Lan',
  createdAt: '2026-01-01T00:00:00Z',
  consentAction: null,
  hasLinkedAccount: false,
  consentConfirmedByName: 'Mẹ Lan',
};

const adultProfile: ProfileListItem = {
  ...minorProfile,
  id: 'profile-ong',
  displayName: 'Ông Nội',
  birthYear: 1955,
};

const mainSession: ProfileSession = {
  account: { id: 'acc-lan', displayName: 'Mẹ Lan', isSystemAdmin: false, healthProfileId: null },
  family: { id: 'fam-1', name: 'Nhà An', isOwner: true },
  role: 'main',
  csrfToken: 'csrf-123',
  authMethod: 'local',
  hasLocalCredential: true,
  onboardingCompletedAt: '2026-11-01T00:00:00.000Z',
  emailStatus: { email: null, emailVerified: false, pendingEmail: null },
  features: { redactionSuggestions: false, localEnrollmentEnabled: false },
};

const memberSession: ProfileSession = {
  ...mainSession,
  account: {
    ...mainSession.account,
    id: 'acc-member',
    displayName: 'Bà Ngoại',
    healthProfileId: 'profile-ong',
  },
  role: 'member',
};

function renderBody(
  session: ProfileSession,
  profiles: readonly ProfileListItem[],
  initialProfileId?: string,
  profilesLoading = false,
) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const html = renderToStaticMarkup(
    <QueryClientProvider client={client}>
      <AccountReminderSettingsBody
        session={session}
        profiles={profiles}
        profilesLoading={profilesLoading}
        initialProfileId={initialProfileId}
      />
    </QueryClientProvider>,
  );
  client.clear();
  return html;
}

describe('TC-816 & SPEC-081 — Thẻ Cài đặt giờ nhắc thuốc tại /account', () => {
  it('main thấy hàng pill hồ sơ confirmed, chọn sẵn initialProfileId và phân biệt hồ sơ trẻ vs người lớn', () => {
    const minorHtml = renderBody(mainSession, [minorProfile, adultProfile], minorProfile.id);
    expect(minorHtml).toContain('role="tablist"');
    expect(minorHtml).toContain('Bé An');
    expect(minorHtml).toContain('Ông Nội');
    expect(minorHtml).toContain('Người nhận nhắc của hồ sơ trẻ là các người giám hộ.');
    expect(minorHtml).toContain('Xem người giám hộ');
    expect(minorHtml).toContain('href="/notifications"');

    const adultHtml = renderBody(mainSession, [minorProfile, adultProfile], adultProfile.id);
    expect(adultHtml).toContain('Người nhận nhắc');
    expect(adultHtml).not.toContain('Người nhận nhắc của hồ sơ trẻ là các người giám hộ.');
  });

  it('main đang tải danh sách hồ sơ hiện trạng thái chờ, không nháy hộp chưa có hồ sơ đồng thuận', () => {
    const html = renderBody(mainSession, [], undefined, true);
    expect(html).toContain('Đang tải danh sách hồ sơ…');
    expect(html).not.toContain('Chưa có hồ sơ đã xác nhận đồng thuận');
  });

  it('main có 0 hồ sơ confirmed hiện hướng dẫn dẫn sang trang Hồ sơ', () => {
    const html = renderBody(mainSession, [{ ...minorProfile, consentStatus: 'pending' }]);
    expect(html).toContain('Chưa có hồ sơ đã xác nhận đồng thuận');
    expect(html).toContain('href="/?view=profiles"');
  });

  it('member liên kết hồ sơ thấy khung giờ và không hiện chọn người nhận; member chưa liên kết thấy thông báo trung tính', () => {
    const linkedHtml = renderBody(memberSession, []);
    expect(linkedHtml).toContain('Khung giờ nhắc');
    expect(linkedHtml).toContain('Thông báo nhắc sẽ gửi trực tiếp tới tài khoản của bạn.');
    expect(linkedHtml).not.toContain('Người nhận nhắc');
    expect(linkedHtml).not.toContain('role="tablist"');

    const unlinkedHtml = renderBody(
      { ...memberSession, account: { ...memberSession.account, healthProfileId: null } },
      [],
    );
    expect(unlinkedHtml).toContain('Tài khoản chưa liên kết hồ sơ sức khỏe.');
    expect(unlinkedHtml).not.toContain('Khung giờ nhắc');
  });
});
