import { describe, expect, it } from 'vitest';
import { DEFAULT_DOSE_SLOTS } from '../domain/DoseSlotConfig.js';
import { getSelfDoseSlots } from './getSelfDoseSlots.js';
import type { DoseSlotRepository } from './ports.js';

describe('DEFAULT_DOSE_SLOTS & getSelfDoseSlots (SPEC-004, SPEC-025, BR-036)', () => {
  it('DEFAULT_DOSE_SLOTS có đủ 4 khung giờ mặc định 07:30, 12:00, 17:00, 20:30 theo thứ tự Sáng → Tối', () => {
    expect(DEFAULT_DOSE_SLOTS).toEqual([
      { slot: 'morning', time: '07:30' },
      { slot: 'noon', time: '12:00' },
      { slot: 'afternoon', time: '17:00' },
      { slot: 'evening', time: '20:30' },
    ]);
  });

  it('getSelfDoseSlots đọc khung giờ hồ sơ đã đồng thuận qua withSelf và chặn 404/409 đúng mã lỗi', async () => {
    const repo = (consentStatus: 'confirmed' | 'withdrawn' | null): DoseSlotRepository => ({
      withFamily: () => {
        throw new Error('Không được gọi withFamily khi đọc self');
      },
      withSelf: (_scope, work) =>
        work({
          findProfile: async () => (consentStatus ? { consentStatus } : null),
          listSlots: async () => [...DEFAULT_DOSE_SLOTS],
        }),
    });
    expect(await getSelfDoseSlots(repo('confirmed'), 'fam-1', 'prof-1')).toEqual({
      ok: true,
      value: [...DEFAULT_DOSE_SLOTS],
    });
    expect(await getSelfDoseSlots(repo('withdrawn'), 'fam-1', 'prof-1')).toEqual({
      ok: false,
      code: 'ERR_CONSENT_REQUIRED',
    });
    expect(await getSelfDoseSlots(repo(null), 'fam-1', 'prof-1')).toEqual({
      ok: false,
      code: 'ERR_NOT_FOUND',
    });
  });
});
