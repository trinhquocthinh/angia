import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import type { SelfReminder } from '@angia/contracts';
import type { HealthProfile, ProfileSession } from '@src/features/profiles/application/ports';
import { vietnamDate } from '@src/features/visitSummary/application/vietnamDate';
import { profileDayRemindersKey } from '../application/profileDayRemindersKey';
import { ProfileDayReminders } from './ProfileDayReminders';

vi.mock('@tanstack/react-router', () => ({
  Link: ({ children, to, params }: { children: ReactNode; to: string; params?: { profileId?: string } }) => {
    const href = params?.profileId ? to.replace('$profileId', params.profileId) : to;
    return <a href={href}>{children}</a>;
  },
}));

const session: ProfileSession = {
  account: { id: 'a', displayName: 'An', isSystemAdmin: false, healthProfileId: null },
  family: { id: 'f', name: 'Nhà', isOwner: false },
  role: 'main',
  csrfToken: 'csrf',
  authMethod: 'local',
  hasLocalCredential: true,
  onboardingCompletedAt: '2026-11-01T00:00:00.000Z',
  emailStatus: { email: null, emailVerified: false, pendingEmail: null },
  features: { redactionSuggestions: false, localEnrollmentEnabled: false },
};
const profile = { id: 'p', consentStatus: 'confirmed' } as HealthProfile;
const reminder: SelfReminder = {
  id: 'r',
  date: '2026-11-02',
  slot: 'morning',
  scheduledAt: '2026-11-02T00:00:00.000Z',
  medications: [{ name: 'Amlodipin', strength: '5 mg', quantityPerDose: '1', doseUnit: 'viên' }],
  confirmation: null,
  canConfirm: true,
  canUndo: false,
};
function render(reminders: SelfReminder[], activeSession: ProfileSession = session) {
  const client = new QueryClient();
  client.setQueryData([...profileDayRemindersKey(activeSession), 'p', vietnamDate()], reminders);
  const html = renderToStaticMarkup(
    <QueryClientProvider client={client}>
      <ProfileDayReminders profile={profile} session={activeSession} />
    </QueryClientProvider>,
  );
  client.clear();
  return html;
}

describe('Lời nhắc của ngày cho main (SPEC-046)', () => {
  it('TC-487: main ghi thay từ danh sách khi API cho phép', () => {
    const html = render([reminder]);
    expect(html).toContain('Sáng · 07:00');
    expect(html).toContain('Amlodipin · 5 mg · 1 viên');
    expect(html).toContain('>Đã dùng</button>');
  });
  it('TC-488: main không được chỉ định chỉ đọc, không có nút ghi và hiện lối tới Cài đặt nhắc thuốc', () => {
    const html = render([{ ...reminder, canConfirm: false }]);
    expect(html).toContain('Amlodipin');
    expect(html).not.toContain('<button');
    expect(html).toContain('href="/profiles/p/reminders"');
    expect(html).toContain('Cài đặt nhắc thuốc');
  });
  it('TC-488: member không được chỉ định không hiện nút ghi hay lối Cài đặt nhắc thuốc', () => {
    const html = render([{ ...reminder, canConfirm: false }], { ...session, role: 'member' });
    expect(html).toContain('Amlodipin');
    expect(html).not.toContain('<button');
    expect(html).not.toContain('Cài đặt nhắc thuốc');
  });
  it('không có lời nhắc thì không dựng nút xác nhận', () => {
    const html = render([]);
    expect(html).toContain('Hôm nay không có lời nhắc.');
    expect(html).not.toContain('<button');
  });
});
