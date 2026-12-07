import type { DoseSlotTimes } from '@src/features/reminders/domain/DoseSlotConfig.js';

interface FutureDoseCourse {
  name: string;
  strength: string | null;
  quantityPerDose: string | null;
  doseUnit: string | null;
  slots: string[];
  startDate: string;
  endDate: string | null;
}

export interface FutureDoseProfile {
  profileId: string;
  consentConfirmed: boolean;
  slotTimes: DoseSlotTimes;
  courses: FutureDoseCourse[];
  assignedAccountIds: string[];
}
