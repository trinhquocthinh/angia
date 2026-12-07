import type { StoredDayReminder } from '@src/features/doseConfirmations/application/ports.js';
import type { ConsentStatus } from '@src/features/profiles/domain/HealthProfile.js';
import type { FamilyAccount } from '@src/features/reminders/domain/ReminderRecipient.js';
import type { FutureDoseProfile } from '../domain/FutureDoseProfile.js';

export interface DoseWeekProfileRow {
  profileId: string;
  displayName: string;
  birthYear: number | null;
  consentStatus: ConsentStatus;
}

export interface DoseWeekStore {
  profiles(): Promise<DoseWeekProfileRow[]>;
  accounts(): Promise<FamilyAccount[]>;
  assignedAccountIds(profileId: string): Promise<string[]>;
  reminders(profileId: string, from: string, to: string): Promise<StoredDayReminder[]>;
  futureProfile(
    profileId: string,
    assignedAccountIds: string[],
    from: string,
    to: string,
  ): Promise<FutureDoseProfile>;
}

export interface DoseWeekRepository {
  withFamily<T>(
    familyId: string,
    selfProfileId: string | undefined,
    work: (store: DoseWeekStore) => Promise<T>,
  ): Promise<T>;
}
