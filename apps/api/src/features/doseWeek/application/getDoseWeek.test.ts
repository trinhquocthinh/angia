import { describe, expect, it } from 'vitest';
import { getDoseWeek } from './getDoseWeek.js';
import type { DoseWeekRepository, DoseWeekStore } from './ports.js';

const profile = {
  profileId: 'profile',
  displayName: 'Bà',
  birthYear: 1950,
  consentStatus: 'confirmed' as const,
};
const medication = {
  courseId: 'secret',
  name: 'Canxi',
  strength: null,
  quantityPerDose: null,
  doseUnit: null,
};
const stored = {
  id: 'reminder',
  date: '2026-12-07',
  slot: 'morning' as const,
  scheduledAt: '2026-12-07T00:00:00.000Z',
  medications: [medication],
  confirmation: null,
};
const store: DoseWeekStore = {
  profiles: async () => [profile],
  accounts: async () => [{ id: 'main', role: 'main', healthProfileId: null, displayName: 'Mẹ' }],
  assignedAccountIds: async () => ['main'],
  reminders: async () => [stored],
  futureProfile: async () => ({
    profileId: 'profile',
    consentConfirmed: true,
    assignedAccountIds: ['main'],
    slotTimes: { morning: '07:00' },
    courses: [
      {
        name: 'Vitamin',
        strength: null,
        quantityPerDose: '1',
        doseUnit: null,
        slots: ['morning'],
        startDate: '2026-12-09',
        endDate: '2026-12-12',
      },
    ],
  }),
};
const repository = (data = store): DoseWeekRepository => ({
  withFamily: async (_family, _self, work) => work(data),
});
const request = {
  familyId: 'family',
  profileId: undefined,
  from: undefined,
  actor: { accountId: 'main', isMain: true },
};
const now = () => new Date('2026-12-06T17:00:00Z');

describe('Đọc liều trong tuần (SPEC-089)', () => {
  it('tuần mặc định theo hôm nay Việt Nam, 7 ngày; snapshot hôm nay và đợt tương lai; ngày trống không có hồ sơ', async () => {
    const result = await getDoseWeek(repository(), request, now);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value).toMatchObject({ from: '2026-12-07', to: '2026-12-13', today: '2026-12-07' });
    expect(result.value.days).toHaveLength(7);
    expect(result.value.days[0]?.profiles[0]?.slots[0]).toMatchObject({
      reminderId: 'reminder',
      canConfirm: true,
      medications: [{ name: 'Canxi', strength: null }],
    });
    expect(JSON.stringify(result.value)).not.toContain('secret');
    expect(result.value.days[1]?.profiles).toEqual([]);
    expect(result.value.days[2]?.profiles[0]?.slots[0]).toMatchObject({
      reminderId: null,
      canConfirm: false,
    });
    expect(result.value.days[6]?.profiles).toEqual([]);
  });
  it('Thứ 3 không hợp lệ; chọn tuần trước vẫn đủ 7 ngày', async () => {
    expect(await getDoseWeek(repository(), { ...request, from: '2026-12-08' }, now)).toEqual({
      ok: false,
      code: 'ERR_VALIDATION',
    });
    const result = await getDoseWeek(repository(), { ...request, from: '2026-11-30' }, now);
    expect(result.ok && result.value.days.map((d) => d.date)).toEqual([
      '2026-11-30',
      '2026-12-01',
      '2026-12-02',
      '2026-12-03',
      '2026-12-04',
      '2026-12-05',
      '2026-12-06',
    ]);
  });
  it('main loại hồ sơ chưa đồng thuận; tự xem trả 409 hoặc 404 khi không tồn tại', async () => {
    const pending = repository({
      ...store,
      profiles: async () => [{ ...profile, consentStatus: 'pending' }],
    });
    const family = await getDoseWeek(pending, request, now);
    expect(family.ok && family.value.days.every((d) => d.profiles.length === 0)).toBe(true);
    expect(await getDoseWeek(pending, { ...request, profileId: 'profile' }, now)).toEqual({
      ok: false,
      code: 'ERR_CONSENT_REQUIRED',
    });
    expect(
      await getDoseWeek(
        repository({ ...store, profiles: async () => [] }),
        { ...request, profileId: 'missing' },
        now,
      ),
    ).toEqual({ ok: false, code: 'ERR_NOT_FOUND' });
  });
  it('thứ tự hồ sơ giữ theo danh sách; buổi xếp theo giờ và tự xem loại hồ sơ khác', async () => {
    const data = repository({
      ...store,
      profiles: async () => [{ ...profile, profileId: 'second' }, profile],
      reminders: async () => [
        { ...stored, slot: 'evening', scheduledAt: '2026-12-07T12:00:00.000Z' },
        stored,
      ],
    });
    const family = await getDoseWeek(data, request, now);
    expect(family.ok && family.value.days[0]?.profiles.map((p) => p.profileId)).toEqual([
      'second',
      'profile',
    ]);
    expect(family.ok && family.value.days[0]?.profiles[0]?.slots.map((s) => s.slot)).toEqual([
      'morning',
      'evening',
    ]);
    const self = await getDoseWeek(data, { ...request, profileId: 'profile' }, now);
    expect(self.ok && self.value.days[0]?.profiles.map((p) => p.profileId)).toEqual(['profile']);
  });
  it('xác nhận chỉ cho hủy hôm nay theo quyền hiện hành, bản ghi ngày cũ chỉ đọc', async () => {
    const confirmation = {
      profileId: 'profile',
      date: '2026-12-07',
      slot: 'morning' as const,
      confirmedBy: { accountId: 'main', displayName: 'Mẹ' },
      confirmedAt: '2026-12-07T01:00:00.000Z',
    };
    const data = repository({ ...store, reminders: async () => [{ ...stored, confirmation }] });
    const current = await getDoseWeek(data, request, now);
    expect(current.ok && current.value.days[0]?.profiles[0]?.slots[0]).toMatchObject({
      confirmation: { reminderId: 'reminder', confirmedBy: { displayName: 'Mẹ' } },
      canConfirm: false,
      canUndo: true,
    });
    const past = await getDoseWeek(data, request, () => new Date('2026-12-08T03:00:00Z'));
    expect(past.ok && past.value.days[0]?.profiles[0]?.slots[0]).toMatchObject({
      canConfirm: false,
      canUndo: false,
    });
  });
});
