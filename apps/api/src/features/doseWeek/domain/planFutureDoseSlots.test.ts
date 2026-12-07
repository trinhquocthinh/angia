import { describe, expect, it } from 'vitest';
import { planFutureDoseSlots } from './planFutureDoseSlots.js';
import type { FutureDoseProfile } from './FutureDoseProfile.js';

const date = '2026-12-09';
const accounts = [{ id: 'main', role: 'main' as const, healthProfileId: null, displayName: 'Mẹ' }];
const course = {
  name: 'Canxi',
  strength: '500mg',
  quantityPerDose: '1',
  doseUnit: 'viên',
  slots: ['morning'],
  startDate: date,
  endDate: null,
};
const profile: FutureDoseProfile = {
  profileId: 'profile',
  consentConfirmed: true,
  assignedAccountIds: ['main'],
  slotTimes: { morning: '07:00', evening: '19:00' },
  courses: [course],
};

describe('Lập buổi tương lai (SPEC-089, cùng quy tắc SPEC-027)', () => {
  it('TC-071: gộp thuốc theo buổi, xếp tên tiếng Việt, không lộ mã đợt và không cho xác nhận', () => {
    const slots = planFutureDoseSlots(
      { ...profile, courses: [course, { ...course, name: 'Aspirin' }] },
      accounts,
      date,
    );
    expect(slots).toEqual([
      {
        reminderId: null,
        slot: 'morning',
        scheduledAt: '2026-12-09T00:00:00.000Z',
        medications: [
          { name: 'Aspirin', strength: '500mg', quantityPerDose: '1', doseUnit: 'viên' },
          { name: 'Canxi', strength: '500mg', quantityPerDose: '1', doseUnit: 'viên' },
        ],
        confirmation: null,
        canConfirm: false,
        canUndo: false,
      },
    ]);
  });
  it('TC-072: ngày bắt đầu/kết thúc có liều; trước/sau khoảng ngày không có liều', () => {
    const finite = { ...profile, courses: [{ ...course, endDate: date }] };
    expect(planFutureDoseSlots(finite, accounts, date)).toHaveLength(1);
    expect(planFutureDoseSlots(finite, accounts, '2026-12-08')).toEqual([]);
    expect(planFutureDoseSlots(finite, accounts, '2026-12-10')).toEqual([]);
  });
  it('bỏ Khi cần và buổi thiếu giờ; giờ tối tính theo Việt Nam', () => {
    const courses = [
      { ...course, slots: ['as_needed'] },
      { ...course, slots: ['noon', 'evening'] },
    ];
    expect(planFutureDoseSlots({ ...profile, courses }, accounts, date)).toMatchObject([
      { slot: 'evening', scheduledAt: '2026-12-09T12:00:00.000Z' },
    ]);
  });
  it('không có đồng thuận hoặc không có người nhận hợp lệ thì không có buổi', () => {
    expect(planFutureDoseSlots({ ...profile, consentConfirmed: false }, accounts, date)).toEqual([]);
    expect(planFutureDoseSlots(profile, [], date)).toEqual([]);
    expect(planFutureDoseSlots(profile, [{ ...accounts[0]!, role: 'member' }], date)).toEqual([]);
  });
  it('hồ sơ liên kết nhận qua chính tài khoản, bỏ chỉ định đã hết hiệu lực', () => {
    const linked = [{ id: 'linked', role: 'member' as const, healthProfileId: 'profile', displayName: 'Bà' }];
    expect(planFutureDoseSlots(profile, linked, date)).toHaveLength(1);
  });
});
