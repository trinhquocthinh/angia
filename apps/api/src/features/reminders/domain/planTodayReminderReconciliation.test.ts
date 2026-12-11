import { describe, expect, it } from 'vitest';
import type { FamilyAccount } from './ReminderRecipient.js';
import {
  planTodayReminderReconciliation,
  type ExistingTodayReminder,
  type TodayReminderProfileSnapshot,
} from './planTodayReminderReconciliation.js';

type TodayCourseSnapshot = TodayReminderProfileSnapshot['courses'][number];

const accounts: FamilyAccount[] = [
  { id: 'acc-owner', displayName: 'Chủ hộ', role: 'main', healthProfileId: null },
  { id: 'acc-member', displayName: 'Mẹ', role: 'member', healthProfileId: 'prof-linked' },
];

const course = (overrides: Partial<TodayCourseSnapshot> = {}): TodayCourseSnapshot => ({
  id: 'c-1',
  name: 'Amlodipin',
  strength: '5 mg',
  quantityPerDose: '1',
  doseUnit: 'viên',
  slots: ['morning', 'afternoon', 'evening'],
  startDate: '2026-12-11',
  endDate: null,
  ...overrides,
});

const profile = (overrides: Partial<TodayReminderProfileSnapshot> = {}): TodayReminderProfileSnapshot => ({
  profileId: 'prof-1',
  consentConfirmed: true,
  slotTimes: { morning: '07:30', afternoon: '17:00', evening: '20:00' },
  courses: [course()],
  assignedAccountIds: ['acc-owner'],
  ...overrides,
});

describe('planTodayReminderReconciliation (SPEC-027, BR-037)', () => {
  it('nhập đơn lúc 12:00 trưa: bỏ qua buổi sáng đã qua, chỉ insert buổi chiều/tối còn hạn và bỏ as_needed', () => {
    const now = new Date('2026-12-11T12:00:00+07:00');
    const courses = [
      course({ id: 'c-b', name: 'Vitamin D3', slots: ['evening'] }),
      course({ id: 'c-a', name: 'Amlodipin', slots: ['morning', 'afternoon', 'evening'] }),
      course({ id: 'c-prn', name: 'Paracetamol', slots: ['as_needed'] }),
      course({ id: 'c-future', name: 'Thuốc ngày mai', startDate: '2026-12-12', slots: ['evening'] }),
      course({ id: 'c-ended', name: 'Thuốc đã dừng', endDate: '2026-12-10', slots: ['afternoon'] }),
    ];
    const actions = planTodayReminderReconciliation(profile({ courses }), accounts, [], '2026-12-11', now);
    expect(actions).toEqual([
      {
        kind: 'insert',
        slot: 'afternoon',
        scheduledAt: new Date('2026-12-11T17:00:00+07:00'),
        medications: [
          { courseId: 'c-a', name: 'Amlodipin', strength: '5 mg', quantityPerDose: '1', doseUnit: 'viên' },
        ],
      },
      {
        kind: 'insert',
        slot: 'evening',
        scheduledAt: new Date('2026-12-11T20:00:00+07:00'),
        medications: [
          { courseId: 'c-a', name: 'Amlodipin', strength: '5 mg', quantityPerDose: '1', doseUnit: 'viên' },
          { courseId: 'c-b', name: 'Vitamin D3', strength: '5 mg', quantityPerDose: '1', doseUnit: 'viên' },
        ],
      },
    ]);
  });

  it('buổi đã có dose_confirmations được giữ nguyên bất biến dù thuốc đổi, dừng hết thuốc hay rút đồng thuận', () => {
    const now = new Date('2026-12-11T12:00:00+07:00');
    const existing: ExistingTodayReminder[] = [
      {
        id: 'rem-morning',
        slot: 'morning',
        scheduledAt: new Date('2026-12-11T07:30:00+07:00'),
        sentAt: new Date('2026-12-11T07:31:00+07:00'),
        hasConfirmation: true,
      },
    ];
    const actions = planTodayReminderReconciliation(
      profile({ consentConfirmed: false, courses: [] }),
      accounts,
      existing,
      '2026-12-11',
      now,
    );
    expect(actions).toEqual([]);
  });

  it('buổi đã có chưa xác nhận: sentAt=null cập nhật cả medications & scheduledAt; sentAt!=null chỉ cập nhật medications', () => {
    const now = new Date('2026-12-11T12:00:00+07:00');
    const existing: ExistingTodayReminder[] = [
      {
        id: 'rem-morning-sent',
        slot: 'morning',
        scheduledAt: new Date('2026-12-11T07:00:00+07:00'),
        sentAt: new Date('2026-12-11T07:01:00+07:00'),
        hasConfirmation: false,
      },
      {
        id: 'rem-evening-unsent',
        slot: 'evening',
        scheduledAt: new Date('2026-12-11T20:00:00+07:00'),
        sentAt: null,
        hasConfirmation: false,
      },
    ];
    const updatedProfile = profile({
      slotTimes: { morning: '08:00', evening: '20:30' },
      courses: [course({ id: 'c-new', name: 'Metformin', slots: ['morning', 'evening'] })],
    });
    const actions = planTodayReminderReconciliation(updatedProfile, accounts, existing, '2026-12-11', now);
    expect(actions).toEqual([
      {
        kind: 'update',
        id: 'rem-morning-sent',
        slot: 'morning',
        scheduledAt: null,
        medications: [
          { courseId: 'c-new', name: 'Metformin', strength: '5 mg', quantityPerDose: '1', doseUnit: 'viên' },
        ],
      },
      {
        kind: 'update',
        id: 'rem-evening-unsent',
        slot: 'evening',
        scheduledAt: new Date('2026-12-11T20:30:00+07:00'),
        medications: [
          { courseId: 'c-new', name: 'Metformin', strength: '5 mg', quantityPerDose: '1', doseUnit: 'viên' },
        ],
      },
    ]);
  });

  it('xóa lời nhắc chưa xác nhận khi hết thuốc buổi đó, xóa khung giờ, hết người nhận hoặc rút đồng thuận', () => {
    const now = new Date('2026-12-11T12:00:00+07:00');
    const existing: ExistingTodayReminder[] = [
      {
        id: 'rem-afternoon',
        slot: 'afternoon',
        scheduledAt: new Date('2026-12-11T17:00:00+07:00'),
        sentAt: null,
        hasConfirmation: false,
      },
      {
        id: 'rem-evening',
        slot: 'evening',
        scheduledAt: new Date('2026-12-11T20:00:00+07:00'),
        sentAt: null,
        hasConfirmation: false,
      },
    ];
    // Dừng hết thuốc buổi tối và xóa giờ buổi chiều
    expect(
      planTodayReminderReconciliation(
        profile({
          slotTimes: { evening: '20:00' },
          courses: [course({ slots: ['afternoon'] })],
        }),
        accounts,
        existing,
        '2026-12-11',
        now,
      ),
    ).toEqual([
      { kind: 'delete', id: 'rem-afternoon', slot: 'afternoon' },
      { kind: 'delete', id: 'rem-evening', slot: 'evening' },
    ]);

    // Hết người nhận hợp lệ
    expect(
      planTodayReminderReconciliation(
        profile({ assignedAccountIds: [] }),
        accounts,
        existing,
        '2026-12-11',
        now,
      ),
    ).toEqual([
      { kind: 'delete', id: 'rem-afternoon', slot: 'afternoon' },
      { kind: 'delete', id: 'rem-evening', slot: 'evening' },
    ]);
  });

  it('hồ sơ đã liên kết tự lấy tài khoản liên kết làm người nhận dù assignedAccountIds rỗng', () => {
    const now = new Date('2026-12-11T12:00:00+07:00');
    const actions = planTodayReminderReconciliation(
      profile({
        profileId: 'prof-linked',
        assignedAccountIds: [],
        slotTimes: { evening: '20:00' },
        courses: [course({ slots: ['evening'] })],
      }),
      accounts,
      [],
      '2026-12-11',
      now,
    );
    expect(actions).toHaveLength(1);
    expect(actions[0]).toMatchObject({ kind: 'insert', slot: 'evening' });
  });
});
