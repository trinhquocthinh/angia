import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ComponentProps } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ProfileListItem, ProfileSession } from '@src/features/profiles/application/ports';
import { OnboardingChecklist } from './OnboardingChecklist';

vi.mock('@tanstack/react-router', () => ({
  Link: ({
    to,
    params,
    children,
    ...props
  }: ComponentProps<'a'> & { to: string; params?: Record<string, string> }) => {
    const href = params
      ? Object.entries(params).reduce((acc, [key, value]) => acc.replace(`$${key}`, value), to)
      : to;
    return (
      <a {...props} href={href}>
        {children}
      </a>
    );
  },
}));

const session: ProfileSession = {
  account: { id: 'u-1', displayName: 'Chủ hộ', isSystemAdmin: false, healthProfileId: null },
  family: { id: 'f-1', name: 'Nhà An Gen', isOwner: true },
  role: 'main',
  csrfToken: 'csrf',
  authMethod: 'local',
  hasLocalCredential: true,
  emailStatus: { email: null, emailVerified: false, pendingEmail: null },
  onboardingCompletedAt: null,
  hasMedicationData: false,
  features: { redactionSuggestions: false, localEnrollmentEnabled: true },
};

const ownerSession: ProfileSession = {
  ...session,
  account: { ...session.account, healthProfileId: 'self' },
};

const selfProfile: ProfileListItem = {
  heightCm: null,
  weightKg: null,
  latestBloodPressure: null,
  latestBloodGlucose: null,
  id: 'self',
  familyId: 'f-1',
  displayName: 'Chủ hộ',
  birthYear: 1985,
  vitalsEnabled: true,
  consentConfirmedAt: '2026-10-01T00:00:00Z',
  consentConfirmedBy: 'u-1',
  consentConfirmedByName: 'Chủ hộ',
  consentBasis: 'self',
  createdAt: '2026-10-01T00:00:00Z',
  consentStatus: 'confirmed',
  consentSource: 'self',
  consentRespondentName: 'Chủ hộ',
  consentAction: null,
  hasLinkedAccount: true,
};

const memberProfile: ProfileListItem = {
  ...selfProfile,
  id: 'p-1',
  displayName: 'Bà ngoại',
  birthYear: 1955,
  vitalsEnabled: null,
  consentSource: null,
  consentRespondentName: null,
  hasLinkedAccount: false,
};

function renderChecklist(targetSession: ProfileSession, profiles: ProfileListItem[]) {
  const client = new QueryClient();
  const html = renderToStaticMarkup(
    <QueryClientProvider client={client}>
      <OnboardingChecklist session={targetSession} profiles={profiles} onLinkProfile={() => undefined} />
    </QueryClientProvider>,
  );
  client.clear();
  return html;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('Checklist khởi đầu 4 bước trên trang chủ', () => {
  it('TC-863: chưa có hồ sơ thì hiển thị 4 bước và gợi ý Thêm thành viên', () => {
    const html = renderChecklist(session, []);
    expect(html).toContain('1/4 bước');
    expect(html).toContain('Tạo gia đình');
    expect(html).toContain('Thêm thành viên');
    expect(html).toContain('Liên kết tài khoản');
    expect(html).toContain('Tạo đơn thuốc đầu tiên');
    expect(html).toContain('href="/profiles/new"');
  });

  it('TC-863: đồng quản lý không có hồ sơ riêng vẫn đếm hồ sơ gia đình bình thường', () => {
    const unlinkedHtml = renderChecklist(session, [memberProfile]);
    expect(unlinkedHtml).toContain('2/4 bước');
    expect(unlinkedHtml).toContain('Liên kết cho Bà ngoại');
    expect(unlinkedHtml).toContain('Bỏ qua (tự quản lý hộ)');

    const linkedHtml = renderChecklist(session, [{ ...memberProfile, hasLinkedAccount: true }]);
    expect(linkedHtml).toContain('3/4 bước');
    expect(linkedHtml).toContain('href="/profiles/p-1/manual"');
  });

  it('TC-863: ẩn checklist khi người dùng đã hoàn tất onboarding', () => {
    const html = renderChecklist({ ...session, onboardingCompletedAt: '2026-12-01T00:00:00Z' }, []);
    expect(html).toBe('');
  });

  it('TC-863 / SPEC-064: nhà mới lập chỉ có hồ sơ tự thân vẫn ở 1/4 bước và gợi ý Thêm thành viên', () => {
    for (const profiles of [[selfProfile], [] as ProfileListItem[]]) {
      const html = renderChecklist(ownerSession, profiles);
      expect(html).toContain('1/4 bước');
      expect(html).toContain('href="/profiles/new"');
      expect(html).not.toContain('3/4 bước');
      expect(html).not.toContain('Chụp / tải đơn thuốc');
    }
  });

  it('TC-863 / SPEC-082: loại hồ sơ self khỏi bước liên kết và không trỏ Nhập tay vào self khi người thân chưa đồng thuận', () => {
    const pendingMember: ProfileListItem = {
      ...memberProfile,
      consentStatus: 'pending',
      consentConfirmedAt: null,
      hasLinkedAccount: false,
    };
    const linkStepHtml = renderChecklist(ownerSession, [selfProfile, pendingMember]);
    expect(linkStepHtml).toContain('2/4 bước');
    expect(linkStepHtml).toContain('Liên kết cho Bà ngoại');
    expect(linkStepHtml).not.toContain('Liên kết cho Chủ hộ');

    vi.stubGlobal('localStorage', {
      getItem: (key: string) => (key === 'angia-onboarding-skip-link:f-1' ? '1' : null),
      setItem: () => undefined,
    });
    const skippedHtml = renderChecklist(ownerSession, [selfProfile, pendingMember]);
    expect(skippedHtml).toContain('3/4 bước');
    expect(skippedHtml).toContain('href="/upload"');
    expect(skippedHtml).not.toContain('Nhập tay');
    expect(skippedHtml).not.toContain('/profiles/self/manual');
  });

  it('TC-863 / SPEC-082: nút Nhập tay trỏ đúng hồ sơ người thân đã đồng thuận thay vì self', () => {
    const confirmedLinkedMember: ProfileListItem = {
      ...memberProfile,
      consentStatus: 'confirmed',
      hasLinkedAccount: true,
    };
    const html = renderChecklist(ownerSession, [selfProfile, confirmedLinkedMember]);
    expect(html).toContain('3/4 bước');
    expect(html).toContain('href="/profiles/p-1/manual"');
    expect(html).not.toContain('/profiles/self/manual');
  });
});
