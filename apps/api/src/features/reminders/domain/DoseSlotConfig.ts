// BR-036: khung giờ buổi của hồ sơ (DoseSlot). Giờ dạng "HH:mm" theo giờ Việt Nam.
export const DAILY_SLOTS = ['morning', 'noon', 'afternoon', 'evening'] as const;
export type DailySlot = (typeof DAILY_SLOTS)[number];
export type DoseSlotTimes = { [slot in DailySlot]?: string | undefined };
export interface DoseSlotTime {
  slot: DailySlot;
  time: string;
}

// SPEC-004 / SPEC-025 / BR-036: 4 khung giờ mặc định khởi tạo cho hồ sơ mới hoặc hồ sơ cũ chưa từng cài giờ.
export const DEFAULT_DOSE_SLOTS: readonly DoseSlotTime[] = [
  { slot: 'morning', time: '07:30' },
  { slot: 'noon', time: '12:00' },
  { slot: 'afternoon', time: '17:00' },
  { slot: 'evening', time: '20:30' },
];
