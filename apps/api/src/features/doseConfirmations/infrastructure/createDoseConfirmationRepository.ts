import type { HealthMasterKeyRing } from '@angia/crypto';
import { sealText } from '@src/shared/crypto/clinicalCryptoHelpers.js';
import { loadFamilyEnvelopeCrypto } from '@src/shared/crypto/loadFamilyEnvelopeCrypto.js';
import { and, eq } from 'drizzle-orm';
import type { Database } from '@src/shared/db/createDatabase.js';
import { doseConfirmations, healthProfiles } from '@src/shared/db/schema/index.js';
import { newId } from '@src/shared/db/schema/newId.js';
import { type FamilyScopedTx, withFamilyScope } from '@src/shared/db/withFamilyScope.js';
import type { DoseConfirmationRepository } from '../application/ports.js';
import { listDayReminderRows } from './listDayReminderRows.js';
import { loadDoseAudience } from './loadDoseAudience.js';
import { lockReminderForConfirmation } from './lockReminderForConfirmation.js';

async function insertDoseConfirmation(
  tx: FamilyScopedTx,
  familyId: string,
  masterKeys: HealthMasterKeyRing,
  reminder: {
    id: string;
    profileId: string;
    date: string;
    slot: 'morning' | 'noon' | 'afternoon' | 'evening';
  },
  accountId: string,
  displayName: string,
  confirmedAt: Date,
) {
  const crypto = await loadFamilyEnvelopeCrypto(tx, masterKeys, familyId);
  const id = newId();
  await tx.insert(doseConfirmations).values({
    id,
    familyId,
    healthProfileId: reminder.profileId,
    date: reminder.date,
    slot: reminder.slot,
    reminderId: reminder.id,
    confirmedByAccountId: accountId,
    confirmedByName: sealText(
      crypto,
      familyId,
      reminder.profileId,
      'dose_confirmations',
      id,
      'confirmed_by_name',
      displayName,
    ),
    confirmedAt,
  });
  return {
    profileId: reminder.profileId,
    date: reminder.date,
    slot: reminder.slot,
    confirmedBy: { accountId, displayName },
    confirmedAt: confirmedAt.toISOString(),
  };
}

export function createDoseConfirmationRepository(
  db: Database,
  masterKeys: HealthMasterKeyRing,
): DoseConfirmationRepository {
  return {
    withFamily: (familyId, work) =>
      withFamilyScope(db, familyId, (tx) =>
        work({
          lockReminder: (reminderId) => lockReminderForConfirmation(tx, familyId, reminderId, masterKeys),
          insert: (reminder, accountId, displayName, confirmedAt) =>
            insertDoseConfirmation(tx, familyId, masterKeys, reminder, accountId, displayName, confirmedAt),
          remove: async (reminder) => {
            await tx
              .delete(doseConfirmations)
              .where(
                and(
                  eq(doseConfirmations.healthProfileId, reminder.profileId),
                  eq(doseConfirmations.date, reminder.date),
                  eq(doseConfirmations.slot, reminder.slot),
                ),
              );
          },
        }),
      ),
    withProfileDay: (familyId, profileId, work) =>
      withFamilyScope(db, familyId, (tx) =>
        work({
          consentStatus: async () => {
            const [profile] = await tx
              .select({ consentStatus: healthProfiles.consentStatus })
              .from(healthProfiles)
              .where(and(eq(healthProfiles.id, profileId), eq(healthProfiles.familyId, familyId)));
            return profile?.consentStatus ?? null;
          },
          audience: () => loadDoseAudience(tx, familyId, profileId, masterKeys),
          reminders: (date) => listDayReminderRows(tx, familyId, profileId, date, masterKeys),
        }),
      ),
  };
}
