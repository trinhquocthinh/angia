import { describe, expect, it } from 'vitest';
import {
  buildDayTimeline,
  defaultSelectedDate,
  doseCountLabel,
  hasAnyDoseInWeek,
  summarizeDay,
} from './summarizeDoseWeek';

const sampleWeek = {
  from: '2026-12-07',
  to: '2026-12-13',
  today: '2026-12-07',
  days: [
    {
      date: '2026-12-07',
      profiles: [
        {
          profileId: 'p-me',
          displayName: 'Mẹ',
          birthYear: 1985,
          slots: [
            {
              reminderId: 'r-1',
              slot: 'morning' as const,
              scheduledAt: '2026-12-07T00:00:00.000Z',
              medications: [{ name: 'Amlodipin', strength: '5mg', quantityPerDose: '1', doseUnit: 'viên' }],
              confirmation: {
                reminderId: 'r-1',
                profileId: 'p-me',
                date: '2026-12-07',
                slot: 'morning' as const,
                confirmedBy: { accountId: 'a-1', displayName: 'Mẹ' },
                confirmedAt: '2026-12-07T00:12:00.000Z',
              },
              canConfirm: false,
              canUndo: true,
            },
            {
              reminderId: 'r-2',
              slot: 'evening' as const,
              scheduledAt: '2026-12-07T12:30:00.000Z',
              medications: [{ name: 'Metformin', strength: '500mg', quantityPerDose: '1', doseUnit: 'viên' }],
              confirmation: null,
              canConfirm: true,
              canUndo: false,
            },
          ],
        },
        {
          profileId: 'p-an',
          displayName: 'Bé An',
          birthYear: 2019,
          slots: [
            {
              reminderId: 'r-3',
              slot: 'morning' as const,
              scheduledAt: '2026-12-07T00:30:00.000Z',
              medications: [{ name: 'Siro ho', strength: '5ml', quantityPerDose: '5', doseUnit: 'ml' }],
              confirmation: {
                reminderId: 'r-3',
                profileId: 'p-an',
                date: '2026-12-07',
                slot: 'morning' as const,
                confirmedBy: { accountId: 'a-1', displayName: 'Mẹ' },
                confirmedAt: '2026-12-07T00:35:00.000Z',
              },
              canConfirm: false,
              canUndo: false,
            },
            {
              reminderId: 'r-4',
              slot: 'evening' as const,
              scheduledAt: '2026-12-07T12:30:00.000Z',
              medications: [{ name: 'Siro ho', strength: '5ml', quantityPerDose: '5', doseUnit: 'ml' }],
              confirmation: null,
              canConfirm: true,
              canUndo: false,
            },
          ],
        },
        {
          profileId: 'p-ngoai',
          displayName: 'Bà ngoại',
          birthYear: 1955,
          slots: [
            {
              reminderId: 'r-5',
              slot: 'noon' as const,
              scheduledAt: '2026-12-07T05:30:00.000Z',
              medications: [
                { name: 'Vitamin D3', strength: '1000 IU', quantityPerDose: '1', doseUnit: 'viên' },
              ],
              confirmation: null,
              canConfirm: true,
              canUndo: false,
            },
          ],
        },
        {
          profileId: 'p-ba',
          displayName: 'Ba',
          birthYear: 1983,
          slots: [
            {
              reminderId: 'r-6',
              slot: 'afternoon' as const,
              scheduledAt: '2026-12-07T08:00:00.000Z',
              medications: [{ name: 'Vitamin C', strength: '500mg', quantityPerDose: '1', doseUnit: 'viên' }],
              confirmation: null,
              canConfirm: true,
              canUndo: false,
            },
            {
              reminderId: 'r-7',
              slot: 'evening' as const,
              scheduledAt: '2026-12-07T14:00:00.000Z',
              medications: [
                { name: 'Atorvastatin', strength: '10mg', quantityPerDose: '1', doseUnit: 'viên' },
              ],
              confirmation: null,
              canConfirm: true,
              canUndo: false,
            },
          ],
        },
      ],
    },
    {
      date: '2026-12-08',
      profiles: [
        {
          profileId: 'p-me',
          displayName: 'Mẹ',
          birthYear: 1985,
          slots: [
            {
              reminderId: null,
              slot: 'morning' as const,
              scheduledAt: '2026-12-08T00:00:00.000Z',
              medications: [{ name: 'Amlodipin', strength: '5mg', quantityPerDose: '1', doseUnit: 'viên' }],
              confirmation: null,
              canConfirm: false,
              canUndo: false,
            },
          ],
        },
      ],
    },
    { date: '2026-12-09', profiles: [] },
    { date: '2026-12-10', profiles: [] },
    { date: '2026-12-11', profiles: [] },
    { date: '2026-12-12', profiles: [] },
    { date: '2026-12-13', profiles: [] },
  ],
};

const emptyWeek = {
  from: '2026-12-14',
  to: '2026-12-20',
  today: '2026-12-07',
  days: [
    '2026-12-14',
    '2026-12-15',
    '2026-12-16',
    '2026-12-17',
    '2026-12-18',
    '2026-12-19',
    '2026-12-20',
  ].map((date) => ({ date, profiles: [] })),
};

describe('Tóm tắt và gom dòng thời gian liều trong tuần (SPEC-089)', () => {
  it('SPEC-089: đếm số buổi đã dùng và chưa dùng của cả ngày lẫn từng thành viên', () => {
    const summary = summarizeDay(sampleWeek.days[0]!);
    expect(summary.takenCount).toBe(2);
    expect(summary.pendingCount).toBe(5);
    expect(summary.totalCount).toBe(7);
    expect(doseCountLabel(summary.takenCount, summary.pendingCount)).toBe('Đã dùng 2 · Chưa dùng 5');
    expect(doseCountLabel(0, 3, true)).toBe('3 buổi');
    expect(
      summary.members.map((member) => ({
        name: member.displayName,
        label: doseCountLabel(member.takenCount, member.pendingCount),
      })),
    ).toEqual([
      { name: 'Mẹ', label: 'Đã dùng 1 · Chưa dùng 1' },
      { name: 'Bé An', label: 'Đã dùng 1 · Chưa dùng 1' },
      { name: 'Bà ngoại', label: 'Đã dùng 0 · Chưa dùng 1' },
      { name: 'Ba', label: 'Đã dùng 0 · Chưa dùng 2' },
    ]);
  });

  it('SPEC-089: gom các buổi theo thứ tự Sáng/Trưa/Chiều/Tối, sắp xếp theo giờ VN và ẩn buổi trống', () => {
    const blocks = buildDayTimeline(sampleWeek.days[0]!);
    expect(blocks.map((block) => block.slot)).toEqual(['morning', 'noon', 'afternoon', 'evening']);
    expect(blocks[0]).toMatchObject({
      label: 'Sáng',
      timeRange: '07:00 – 07:30',
      memberNames: ['Mẹ', 'Bé An'],
      takenCount: 2,
      pendingCount: 0,
    });
    expect(blocks[1]).toMatchObject({
      label: 'Trưa',
      timeRange: '12:30',
      memberNames: ['Bà ngoại'],
      takenCount: 0,
      pendingCount: 1,
    });
    expect(blocks[3]).toMatchObject({
      label: 'Tối',
      timeRange: '19:30 – 21:00',
      memberNames: ['Mẹ', 'Bé An', 'Ba'],
      takenCount: 0,
      pendingCount: 3,
    });
    expect(blocks[3]?.entries.map((entry) => `${entry.profile.displayName}@${entry.time}`)).toEqual([
      'Mẹ@19:30',
      'Bé An@19:30',
      'Ba@21:00',
    ]);

    const tuesdayBlocks = buildDayTimeline(sampleWeek.days[1]!);
    expect(tuesdayBlocks.map((block) => block.slot)).toEqual(['morning']);
  });

  it('SPEC-089: nhận diện tuần trống và chọn ngày mặc định hợp lý', () => {
    expect(hasAnyDoseInWeek(sampleWeek)).toBe(true);
    expect(hasAnyDoseInWeek(emptyWeek)).toBe(false);
    expect(defaultSelectedDate(sampleWeek)).toBe('2026-12-07');
    expect(defaultSelectedDate(emptyWeek)).toBe('2026-12-14');
    const otherWeek = {
      ...sampleWeek,
      today: '2026-11-30',
      days: [{ date: '2026-12-07', profiles: [] }, sampleWeek.days[1]!, ...sampleWeek.days.slice(2)],
    };
    expect(defaultSelectedDate(otherWeek)).toBe('2026-12-08');
  });
});
