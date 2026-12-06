import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import type { ProfileListItem, ProfileSession } from '../../application/ports';
import { ProfileConditionSearch } from './ProfileConditionSearch';

vi.mock('@tanstack/react-router', () => ({
  Link: ({ children, to }: { children: ReactNode; to: string }) => <a href={to}>{children}</a>,
}));
vi.mock('@src/features/prescriptions/application/usePrescriptionChain', () => ({
  usePrescriptionChain: () => ({
    isPending: false,
    data: [
      {
        id: 'p-1',
        issuedDate: '2026-11-15',
        facility: 'BV Chợ Rẫy',
        diagnosis: 'Tăng huyết áp',
        itemCount: 2,
        revisitDate: null,
        origin: 'document',
      },
    ],
  }),
}));
vi.mock('@src/features/medications/application/useCurrentMedications', () => ({
  useCurrentMedications: () => ({ isPending: false, data: { today: '2026-12-02', courses: [] } }),
}));
vi.mock('@src/features/painJournal/application/usePainIssues', () => ({
  usePainIssues: () => ({ isPending: false, data: { issues: [] } }),
}));

const session: ProfileSession = {
  account: { id: 'account', displayName: 'Lan', isSystemAdmin: false, healthProfileId: 'prof-1' },
  family: { id: 'family', name: 'Nhà Lan', isOwner: true },
  role: 'main',
  csrfToken: 'csrf',
  authMethod: 'local',
  hasLocalCredential: true,
  onboardingCompletedAt: '2026-11-01T00:00:00Z',
  emailStatus: { email: null, emailVerified: false, pendingEmail: null },
  features: { redactionSuggestions: false, localEnrollmentEnabled: false },
};

const profile: ProfileListItem = {
  heightCm: null,
  weightKg: null,
  latestBloodPressure: null,
  latestBloodGlucose: null,
  id: 'prof-1',
  familyId: 'family',
  displayName: 'Mẹ',
  birthYear: 1962,
  vitalsEnabled: true,
  consentStatus: 'confirmed',
  consentConfirmedAt: '2026-11-04T00:00:00Z',
  consentConfirmedBy: 'account',
  consentBasis: 'self',
  consentSource: 'self',
  consentRespondentName: 'Mẹ',
  createdAt: '2026-11-04T00:00:00Z',
  consentAction: null,
  hasLinkedAccount: false,
  consentConfirmedByName: 'Lan',
};

describe('ProfileConditionSearch — giao diện tìm bệnh trong chi tiết hồ sơ', () => {
  it('hiển thị ô tìm kiếm bệnh và gợi ý chẩn đoán gần đây từ đơn thuốc đã lưu', () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity } } });
    client.setQueryData(
      ['prescriptions', 'account', 'family', 'prof-1', 'list'],
      [
        {
          id: 'p-1',
          issuedDate: '2026-11-15',
          facility: 'BV Chợ Rẫy',
          diagnosis: 'Tăng huyết áp',
          itemCount: 2,
          revisitDate: null,
          origin: 'document',
        },
      ],
    );
    client.setQueryData(['medications', 'account', 'family', 'prof-1', 'current'], {
      today: '2026-12-02',
      courses: [],
    });
    client.setQueryData(['profiles', 'account', 'family', 'pain', 'main', 'prof-1', 'all'], { issues: [] });
    const html = renderToStaticMarkup(
      <QueryClientProvider client={client}>
        <ProfileConditionSearch profile={profile} session={session} />
      </QueryClientProvider>,
    );
    client.clear();
    expect(html).toContain('aria-label="Tìm bệnh trong hồ sơ"');
    expect(html).not.toContain('Chẩn đoán · Thuốc · Sổ đau');
    expect(html).toContain('Nhập tên bệnh, chẩn đoán, thuốc hoặc vùng đau…');
    expect(html).toContain('Ghi nhận gần đây:');
    expect(html).toContain('Tăng huyết áp');
  });
});
