import type { HealthMasterKeyRing } from '@angia/crypto';
import { listEffectiveRecipientIds } from './listEffectiveRecipientIds.js';
import { and, eq, sql } from 'drizzle-orm';
import type { Database } from '@src/shared/db/createDatabase.js';
import { healthProfiles, reminderRecipients } from '@src/shared/db/schema/index.js';
import { withFamilyScope } from '@src/shared/db/withFamilyScope.js';
import { isMinorProfile, openProfileBirthYear } from '@src/shared/crypto/healthProfileCrypto.js';
import { loadFamilyEnvelopeCrypto } from '@src/shared/crypto/loadFamilyEnvelopeCrypto.js';
import type { ReminderRecipientRepository } from '../application/recipientPorts.js';
import { listFamilyAccounts } from './listFamilyAccounts.js';
import { reconcileProfileTodayReminders } from './reconcileProfileTodayReminders.js';

// RLS qua withFamilyScope cho hồ sơ và người nhận; bảng accounts không RLS nên luôn lọc family_id tường
// minh. Khóa dòng hồ sơ (FOR UPDATE) tuần tự hóa hai lệnh lưu đồng thời.
export function createReminderRecipientRepository(
  db: Database,
  masterKeys: HealthMasterKeyRing,
  now: () => Date = () => new Date(),
): ReminderRecipientRepository {
  return {
    withFamily: (familyId, work) =>
      withFamilyScope(db, familyId, (tx) => {
        const ofProfile = (profileId: string) =>
          and(eq(reminderRecipients.healthProfileId, profileId), eq(reminderRecipients.familyId, familyId));
        return work({
          findProfile: async (id) => {
            const [row] = await tx
              .select({
                id: healthProfiles.id,
                consentStatus: healthProfiles.consentStatus,
                birthYear: healthProfiles.birthYear,
                linked: sql<boolean>`EXISTS (SELECT 1 FROM accounts WHERE health_profile_id=${healthProfiles.id})`,
                vnYear: sql<number>`extract(year FROM clock_timestamp() AT TIME ZONE 'Asia/Ho_Chi_Minh')::int`,
              })
              .from(healthProfiles)
              .where(and(eq(healthProfiles.id, id), eq(healthProfiles.familyId, familyId)))
              .for('update');
            if (!row) return null;
            const birthYear =
              row.birthYear === null
                ? null
                : openProfileBirthYear(
                    await loadFamilyEnvelopeCrypto(tx, masterKeys, familyId),
                    familyId,
                    row.id,
                    row.birthYear,
                  );
            return {
              consentStatus: row.consentStatus,
              guardianManaged: isMinorProfile(birthYear, row.vnYear, row.linked),
            };
          },
          listFamilyAccounts: () => listFamilyAccounts(tx, familyId),
          listRecipientIds: (profileId) => listEffectiveRecipientIds(tx, familyId, profileId, masterKeys),
          replaceRecipients: async (profileId, accountIds) => {
            await tx.delete(reminderRecipients).where(ofProfile(profileId));
            await tx
              .insert(reminderRecipients)
              .values(accountIds.map((accountId) => ({ healthProfileId: profileId, familyId, accountId })));
            await reconcileProfileTodayReminders(tx, familyId, profileId, masterKeys, now());
          },
        });
      }),
  };
}
