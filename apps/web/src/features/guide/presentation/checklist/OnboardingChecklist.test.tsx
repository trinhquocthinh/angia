import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ComponentProps } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import type { ProfileListItem, ProfileSession } from '@src/features/profiles/application/ports';
import { OnboardingChecklist } from './OnboardingChecklist';

vi.mock('@tanstack/react-router', () => ({
  Link: ({ to, children, ...props }: ComponentProps<'a'> & { to: string }) => (
    <a {...props} href={to}>
      {children}
    </a>
  ),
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

const memberProfile: ProfileListItem = {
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
  consentConfirmedByName: 'Chủ hộ',
  consentBasis: 'self',
  createdAt: '2026-10-01T00:00:00Z',
  consentStatus: 'confirmed',
  consentSource: null,
  consentRespondentName: null,
  consentAction: null,
  hasLinkedAccount: false,
};

describe('Checklist khởi đầu 4 bước trên trang chủ', () => {
  it('chưa có hồ sơ thì hiển thị 4 bước và gợi ý Thêm thành viên', () => {
    const client = new QueryClient();
    const html = renderToStaticMarkup(
      <QueryClientProvider client={client}>
        <OnboardingChecklist session={session} profiles={[]} onLinkProfile={() => undefined} />
      </QueryClientProvider>,
    );
    expect(html).toContain('1/4 bước');
    expect(html).toContain('Tạo gia đình');
    expect(html).toContain('Thêm thành viên');
    expect(html).toContain('Liên kết tài khoản');
    expect(html).toContain('Tạo đơn thuốc đầu tiên');
    expect(html).toContain('href="/profiles/new"');
    client.clear();
  });

  it('đã có hồ sơ chưa liên kết thì gợi ý Liên kết hoặc Bỏ qua', () => {
    const client = new QueryClient();
    const html = renderToStaticMarkup(
      <QueryClientProvider client={client}>
        <OnboardingChecklist session={session} profiles={[memberProfile]} onLinkProfile={() => undefined} />
      </QueryClientProvider>,
    );
    expect(html).toContain('2/4 bước');
    expect(html).toContain('Liên kết cho Bà ngoại');
    expect(html).toContain('Bỏ qua (tự quản lý hộ)');
    client.clear();
  });

  it('ẩn checklist khi người dùng đã hoàn tất onboarding', () => {
    const client = new QueryClient();
    const html = renderToStaticMarkup(
      <QueryClientProvider client={client}>
        <OnboardingChecklist
          session={{ ...session, onboardingCompletedAt: '2026-12-01T00:00:00Z' }}
          profiles={[]}
          onLinkProfile={() => undefined}
        />
      </QueryClientProvider>,
    );
    expect(html).toBe('');
    client.clear();
  });
});

it('phiên đã có hồ sơ cá nhân tự hoàn tất bước hồ sơ và liên kết', () => {
  const client = new QueryClient();
  const html = renderToStaticMarkup(
    <QueryClientProvider client={client}>
      <OnboardingChecklist
        session={{ ...session, account: { ...session.account, healthProfileId: 'self' } }}
        profiles={[]}
        onLinkProfile={() => undefined}
      />
    </QueryClientProvider>,
  );
  expect(html).toContain('3/4 bước');
  expect(html).not.toContain('href="/profiles/new"');
  client.clear();
});
