import type { DoseSlotList, ReminderRecipients } from '@angia/contracts';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ProfileListItem, ProfileSession } from '@src/features/profiles/application/ports';
import { toDoseSlotForm } from './doseSlotForm';
import {
  buildPostSaveReminderPlan,
  type PostSavePrescriptionItem,
  validatePostSaveReminderSubmission,
} from './postSaveReminderPlan';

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

const twoSlotItems: PostSavePrescriptionItem[] = [
  { name: 'Amlodipin', strength: '5mg', quantityPerDose: 1, doseUnit: 'viên', slots: ['morning'] },
  { name: 'Metformin', strength: '500mg', quantityPerDose: 1, doseUnit: 'viên', slots: ['evening'] },
];

const singleMainRecipients: ReminderRecipients = {
  mode: 'assigned',
  recipients: [],
  candidates: [{ accountId: 'acc-1', displayName: 'Minh Anh' }],
};

afterEach(() => {
  vi.useRealTimers();
});

describe('Kế hoạch bật lịch nhắc sau lưu đơn (BR-036, BR-039, BR-074)', () => {
  it('SPEC-027: đơn chỉ có thuốc khi cần (as_needed) thì không mở Sheet', () => {
    const plan = buildPostSaveReminderPlan({
      profile: adultProfile,
      session,
      items: [
        {
          name: 'Paracetamol',
          strength: '500mg',
          quantityPerDose: 1,
          doseUnit: 'viên',
          slots: ['as_needed'],
        },
      ],
      savedSlots: [],
      recipientsData: singleMainRecipients,
    });
    expect(plan.shouldPrompt).toBe(false);
    expect(plan.prescribedSlots).toEqual([]);
  });

  it('SPEC-025/026: thiếu giờ buổi trong đơn hoặc nhánh 3 chưa có người nhận thì mở Sheet; đủ hết thì không mở', () => {
    const missingTime = buildPostSaveReminderPlan({
      profile: adultProfile,
      session,
      items: twoSlotItems,
      savedSlots: [{ slot: 'morning', time: '07:30' }],
      recipientsData: { ...singleMainRecipients, recipients: singleMainRecipients.candidates },
    });
    expect(missingTime.shouldPrompt).toBe(true);
    expect(missingTime.missingSlots).toEqual(['evening']);
    expect(missingTime.prescribedSlots.map((item) => item.medications)).toEqual([
      ['Amlodipin 5mg · 1 viên'],
      ['Metformin 500mg · 1 viên'],
    ]);

    const missingRecipient = buildPostSaveReminderPlan({
      profile: adultProfile,
      session,
      items: twoSlotItems,
      savedSlots: [
        { slot: 'morning', time: '07:30' },
        { slot: 'evening', time: '20:00' },
      ],
      recipientsData: singleMainRecipients,
    });
    expect(missingRecipient.shouldPrompt).toBe(true);
    expect(missingRecipient.needsRecipients).toBe(true);

    const complete = buildPostSaveReminderPlan({
      profile: adultProfile,
      session,
      items: twoSlotItems,
      savedSlots: [
        { slot: 'morning', time: '07:30' },
        { slot: 'evening', time: '20:00' },
      ],
      recipientsData: { ...singleMainRecipients, recipients: singleMainRecipients.candidates },
    });
    expect(complete.shouldPrompt).toBe(false);
  });

  it('BR-039 nhánh 1 (linked): chỉ cài giờ, không cần chọn người nhận và không gọi PUT recipients', () => {
    const linkedData: ReminderRecipients = {
      mode: 'linked',
      recipients: [{ accountId: 'acc-me', displayName: 'Mẹ Ngọc Lan' }],
      candidates: [],
    };
    const plan = buildPostSaveReminderPlan({
      profile: { ...adultProfile, hasLinkedAccount: true },
      session,
      items: twoSlotItems,
      savedSlots: [{ slot: 'morning', time: '07:30' }],
      recipientsData: linkedData,
    });
    expect(plan.branch).toBe('linked');
    expect(plan.shouldPrompt).toBe(true);
    expect(plan.linkedDisplayName).toBe('Mẹ Ngọc Lan');

    const valid = validatePostSaveReminderSubmission({
      plan,
      form: { ...toDoseSlotForm([{ slot: 'morning', time: '07:30' }]), evening: '20:00' },
      selectedRecipients: [],
    });
    expect(valid).toEqual({
      ok: true,
      slots: { morning: '07:30', evening: '20:00' },
      recipientAccountIds: null,
    });
  });

  it('BR-074 / SPEC-070 nhánh 2 (< 18 chưa liên kết): tách bạch 15/17 tuổi vs 18 tuổi và birthYear=null', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-10T00:00:00Z'));

    for (const birthYear of [2011, 2009]) {
      const minorPlan = buildPostSaveReminderPlan({
        profile: { ...adultProfile, birthYear, hasLinkedAccount: false },
        session,
        items: twoSlotItems,
        savedSlots: [{ slot: 'morning', time: '07:30' }],
        recipientsData: singleMainRecipients,
      });
      expect(minorPlan.branch).toBe('minor_guardian');
      expect(minorPlan.needsRecipients).toBe(false);
      expect(minorPlan.suggestedRecipientIds).toEqual([]);
      const result = validatePostSaveReminderSubmission({
        plan: minorPlan,
        form: { ...toDoseSlotForm([{ slot: 'morning', time: '07:30' }]), evening: '20:00' },
        selectedRecipients: [],
      });
      expect(result).toEqual({
        ok: true,
        slots: { morning: '07:30', evening: '20:00' },
        recipientAccountIds: null,
      });
    }

    for (const birthYear of [2008, null]) {
      const adultPlan = buildPostSaveReminderPlan({
        profile: { ...adultProfile, birthYear, hasLinkedAccount: false },
        session,
        items: twoSlotItems,
        savedSlots: [{ slot: 'morning', time: '07:30' }],
        recipientsData: singleMainRecipients,
      });
      expect(adultPlan.branch).toBe('assigned_adult');
    }
  });

  it('BR-039 nhánh 3 (≥ 18 chưa liên kết): 1 main đang thao tác thì gợi ý tick sẵn; ≥ 2 main để trống', () => {
    const oneMain = buildPostSaveReminderPlan({
      profile: adultProfile,
      session,
      items: twoSlotItems,
      savedSlots: [],
      recipientsData: singleMainRecipients,
    });
    expect(oneMain.autoSuggestedSingleMain).toBe(true);
    expect(oneMain.suggestedRecipientIds).toEqual(['acc-1']);

    const twoMains = buildPostSaveReminderPlan({
      profile: adultProfile,
      session,
      items: twoSlotItems,
      savedSlots: [],
      recipientsData: {
        mode: 'assigned',
        recipients: [],
        candidates: [
          { accountId: 'acc-1', displayName: 'Minh Anh' },
          { accountId: 'acc-2', displayName: 'Bố Hùng' },
        ],
      },
    });
    expect(twoMains.autoSuggestedSingleMain).toBe(false);
    expect(twoMains.suggestedRecipientIds).toEqual([]);
  });

  it('SPEC-025: gộp giờ buổi ngoài đơn đã lưu trước đó và chặn sai thứ tự Sáng < Trưa < Chiều < Tối', () => {
    const savedSlots: DoseSlotList = [
      { slot: 'morning', time: '07:30' },
      { slot: 'noon', time: '12:00' },
    ];
    const plan = buildPostSaveReminderPlan({
      profile: adultProfile,
      session,
      items: twoSlotItems,
      savedSlots,
      recipientsData: singleMainRecipients,
    });
    const merged = validatePostSaveReminderSubmission({
      plan,
      form: { ...toDoseSlotForm(savedSlots), evening: '20:00' },
      selectedRecipients: ['acc-1'],
    });
    expect(merged).toEqual({
      ok: true,
      slots: { morning: '07:30', noon: '12:00', evening: '20:00' },
      recipientAccountIds: ['acc-1'],
    });

    const outOfOrder = validatePostSaveReminderSubmission({
      plan,
      form: { ...toDoseSlotForm(savedSlots), evening: '11:30' },
      selectedRecipients: ['acc-1'],
    });
    expect(outOfOrder.ok).toBe(false);
  });
});
