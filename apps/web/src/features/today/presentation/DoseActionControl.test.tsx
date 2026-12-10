import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { useDoseConfirmation } from '@src/features/doseConfirmations/application/useDoseConfirmation';
import type { ProfileSession } from '@src/features/profiles/application/ports';
import type { WeeklyDoseSlot } from '../domain/summarizeDoseWeek';
import { DoseActionControl } from './DoseActionControl';

type DoseState = ReturnType<typeof useDoseConfirmation>;
const idle: DoseState = {
  pending: null,
  undoCooldown: false,
  failure: null,
  confirm: async () => undefined,
  undo: async () => undefined,
};
let dose = idle;
vi.mock('@src/features/doseConfirmations/application/useDoseConfirmation', () => ({
  useDoseConfirmation: () => dose,
}));

const session = { csrfToken: 'csrf', role: 'main' } as ProfileSession;
const confirmedSlot: WeeklyDoseSlot = {
  reminderId: 'r',
  slot: 'morning',
  scheduledAt: '2026-12-07T00:00:00.000Z',
  medications: [{ name: 'Amlodipin', strength: '5 mg', quantityPerDose: '1', doseUnit: 'viên' }],
  confirmation: {
    reminderId: 'r',
    profileId: 'p',
    date: '2026-12-07',
    slot: 'morning',
    confirmedBy: { accountId: 'a', displayName: 'Mẹ' },
    confirmedAt: '2026-12-07T00:12:00.000Z',
  },
  canConfirm: false,
  canUndo: true,
};

beforeEach(() => {
  dose = idle;
});

describe('Khóa nút "Hủy xác nhận" trên màn Liều trong tuần (SPEC-046)', () => {
  it('TC-486: đang trong thời gian chờ sau xác nhận thì khóa nút "Hủy xác nhận"', () => {
    dose = { ...idle, undoCooldown: true };
    const html = renderToStaticMarkup(<DoseActionControl slot={confirmedSlot} session={session} />);
    expect(html).toContain('Hủy xác nhận');
    expect(html).toContain('disabled=""');
  });

  it('TC-486: hết thời gian chờ thì nút "Hủy xác nhận" mở lại', () => {
    const html = renderToStaticMarkup(<DoseActionControl slot={confirmedSlot} session={session} />);
    expect(html).toContain('Hủy xác nhận');
    expect(html).not.toContain('disabled=""');
  });
});
