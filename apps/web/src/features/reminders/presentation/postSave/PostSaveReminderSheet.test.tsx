import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { DoseSlotList, ReminderRecipients } from '@angia/contracts';
import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ProfileListItem, ProfileSession } from '@src/features/profiles/application/ports';
import type { PostSavePrescriptionItem } from '../../application/postSaveReminderPlan';
import { PostSaveReminderSheet } from './PostSaveReminderSheet';

vi.mock('@tanstack/react-router', () => ({
  Link: ({
    children,
    to,
    params,
    className,
  }: {
    children: ReactNode;
    to: string;
    params?: { profileId?: string };
    className?: string;
  }) => {
    const href = params?.profileId ? to.replace('$profileId', params.profileId) : to;
    return (
      <a href={href} className={className}>
        {children}
      </a>
    );
  },
}));

const session: ProfileSession = {
  account: { id: 'acc-1', displayName: 'Minh Anh', isSystemAdmin: false, healthProfileId: null },
  family: { id: 'fam-1', name: 'Nhà Lan', isOwner: true },
  role: 'main',
  csrfToken: 'csrf',
  authMethod: 'local',
  hasLocalCredential: true,
  onboardingCompletedAt: '2026-11-01T00:00:00.000Z',
  emailStatus: { email: null, emailVerified: false, pendingEmail: null },
  features: { redactionSuggestions: false, localEnrollmentEnabled: false },
};

const adultProfile = {
  id: 'p-1',
  displayName: 'Mẹ Ngọc Lan',
  birthYear: 1965,
  consentStatus: 'confirmed',
  hasLinkedAccount: false,
} as ProfileListItem;

const items: PostSavePrescriptionItem[] = [
  { name: 'Amlodipin', strength: '5mg', quantityPerDose: 1, doseUnit: 'viên', slots: ['morning'] },
  { name: 'Metformin', strength: '500mg', quantityPerDose: 1, doseUnit: 'viên', slots: ['evening'] },
];

function renderSheet(options: {
  profile: ProfileListItem;
  savedSlots: DoseSlotList;
  recipientsData: ReminderRecipients;
}) {
  const client = new QueryClient();
  client.setQueryData(
    ['dose-slots', session.account.id, session.family?.id, options.profile.id],
    options.savedSlots,
  );
  client.setQueryData(
    ['reminder-recipients', session.account.id, session.family?.id, options.profile.id],
    options.recipientsData,
  );
  const saveSlots = vi.fn(async () => options.savedSlots);
  const saveRecipients = vi.fn(async () => options.recipientsData);
  const html = renderToStaticMarkup(
    <QueryClientProvider client={client}>
      <PostSaveReminderSheet
        profile={options.profile}
        session={session}
        items={items}
        onDone={() => undefined}
        doseSlotsRepo={{ get: async () => options.savedSlots, save: saveSlots }}
        recipientsRepo={{ get: async () => options.recipientsData, save: saveRecipients }}
      />
    </QueryClientProvider>,
  );
  client.clear();
  return { html, saveSlots, saveRecipients };
}

afterEach(() => {
  vi.useRealTimers();
});

describe('Sheet bật lịch nhắc sau lưu đơn theo 3 nhánh BR-039 & BR-033', () => {
  it('BR-039 nhánh 3 (≥ 18 chưa liên kết, 1 main): có checkbox gợi ý sẵn, không bịa "Chủ hộ", không tự gọi PUT', () => {
    const { html, saveSlots, saveRecipients } = renderSheet({
      profile: adultProfile,
      savedSlots: [{ slot: 'morning', time: '07:30' }],
      recipientsData: {
        mode: 'assigned',
        recipients: [],
        candidates: [{ accountId: 'acc-1', displayName: 'Minh Anh' }],
      },
    });
    expect(html).toContain('Bật lịch nhắc cho đơn vừa lưu');
    expect(html).toContain('Đã có');
    expect(html).toContain('Chưa có giờ');
    expect(html).toContain('type="checkbox"');
    expect(html).toContain('Minh Anh (Bạn)');
    expect(html).toContain('Gợi ý sẵn — bấm Lưu lịch nhắc để xác nhận');
    expect(html).not.toContain('Chủ hộ');
    expect(saveSlots).not.toHaveBeenCalled();
    expect(saveRecipients).not.toHaveBeenCalled();
  });

  it('BR-074 nhánh 2 (< 18 chưa liên kết): ẩn checkbox người nhận, giải thích < 18 tuổi và có link Người giám hộ', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-10T00:00:00Z'));
    const { html, saveRecipients } = renderSheet({
      profile: { ...adultProfile, id: 'p-minor', displayName: 'Bé An', birthYear: 2009 },
      savedSlots: [{ slot: 'morning', time: '07:30' }],
      recipientsData: {
        mode: 'assigned',
        recipients: [],
        candidates: [{ accountId: 'acc-1', displayName: 'Minh Anh' }],
      },
    });
    expect(html).not.toContain('type="checkbox"');
    expect(html).toContain('dưới 18 tuổi chưa liên kết');
    expect(html).toContain('href="/profiles/p-minor/guardians"');
    expect(html).toContain('Quản lý Người giám hộ');
    expect(saveRecipients).not.toHaveBeenCalled();
  });

  it('BR-039 nhánh 1 (linked): ẩn checkbox người nhận, chỉ cài giờ cho tài khoản liên kết và giữ ngôn từ trung tính BR-033', () => {
    const { html, saveRecipients } = renderSheet({
      profile: { ...adultProfile, hasLinkedAccount: true },
      savedSlots: [{ slot: 'morning', time: '07:30' }],
      recipientsData: {
        mode: 'linked',
        recipients: [{ accountId: 'acc-me', displayName: 'Mẹ Ngọc Lan' }],
        candidates: [],
      },
    });
    expect(html).not.toContain('type="checkbox"');
    expect(html).toContain('đã liên kết tài khoản');
    expect(html).toContain('Mẹ Ngọc Lan');
    for (const forbidden of ['Chưa uống', 'Bỏ thuốc', 'tuân thủ', 'Tốt', 'Xấu', 'Bất thường'])
      expect(html).not.toContain(forbidden);
    expect(saveRecipients).not.toHaveBeenCalled();
  });
});
