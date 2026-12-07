import type { HealthMasterKeyRing } from '@angia/crypto';
import { listDayReminderRows } from '@src/features/doseConfirmations/infrastructure/listDayReminderRows.js';
import { listStoredProfiles } from '@src/features/profiles/infrastructure/listStoredProfiles.js';
import { listEffectiveRecipientIds } from '@src/features/reminders/infrastructure/listEffectiveRecipientIds.js';
import { listFamilyAccounts } from '@src/features/reminders/infrastructure/listFamilyAccounts.js';
import { findSelfProfile } from '@src/features/selfProfile/infrastructure/findSelfProfile.js';
import { loadFamilyEnvelopeCrypto } from '@src/shared/crypto/loadFamilyEnvelopeCrypto.js';
import type { Database } from '@src/shared/db/createDatabase.js';
import { withFamilyScope } from '@src/shared/db/withFamilyScope.js';
import { withSelfScope } from '@src/shared/db/withSelfScope.js';
import type { DoseWeekRepository, DoseWeekStore } from '../application/ports.js';
import { loadFutureDoseProfile } from './loadFutureDoseProfile.js';

export function createDoseWeekRepository(db: Database, masterKeys: HealthMasterKeyRing): DoseWeekRepository {
  return {
    withFamily: (familyId, selfProfileId, work) => {
      const scope: typeof withFamilyScope = selfProfileId
        ? (database, id, callback) =>
            withSelfScope(database, { familyId: id, profileId: selfProfileId }, callback)
        : withFamilyScope;
      return scope(db, familyId, (tx) => {
        const store: DoseWeekStore = {
          profiles: async () => {
            const rows = selfProfileId
              ? [await findSelfProfile(tx, familyId, selfProfileId, masterKeys)].filter((p) => p !== null)
              : await listStoredProfiles(tx, familyId, () =>
                  loadFamilyEnvelopeCrypto(tx, masterKeys, familyId),
                );
            return rows.map(({ id, displayName, birthYear, consentStatus }) => ({
              profileId: id,
              displayName,
              birthYear,
              consentStatus,
            }));
          },
          accounts: () => listFamilyAccounts(tx, familyId),
          assignedAccountIds: (profileId) => listEffectiveRecipientIds(tx, familyId, profileId, masterKeys),
          reminders: (profileId, from, to) =>
            listDayReminderRows(tx, familyId, profileId, from, masterKeys, to),
          futureProfile: (profileId, assigned, from, to) =>
            loadFutureDoseProfile(tx, familyId, profileId, assigned, { from, to }, masterKeys),
        };
        return work(store);
      });
    },
  };
}
