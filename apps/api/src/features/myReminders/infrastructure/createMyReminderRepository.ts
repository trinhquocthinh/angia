import type { HealthMasterKeyRing } from '@angia/crypto';
import { listEffectiveRecipientIds } from '@src/features/reminders/infrastructure/listEffectiveRecipientIds.js';
import { and, eq, sql } from 'drizzle-orm';
import { listDoseConfirmations } from '@src/features/doseConfirmations/infrastructure/listDoseConfirmations.js';
import { listFamilyAccounts } from '@src/features/reminders/infrastructure/listFamilyAccounts.js';
import type { Database } from '@src/shared/db/createDatabase.js';
import { healthProfiles, reminders } from '@src/shared/db/schema/index.js';
import { withFamilyScope } from '@src/shared/db/withFamilyScope.js';
import { openProfileText } from '@src/shared/crypto/healthProfileCrypto.js';
import { loadFamilyEnvelopeCrypto } from '@src/shared/crypto/loadFamilyEnvelopeCrypto.js';
import type { MyReminderRepository, StoredReminderMedication } from '../application/ports.js';

// SPEC-035: một transaction withFamilyScope (RLS) đọc lời nhắc + hồ sơ, tài khoản gia đình và người nhận
// đã lưu. `date` ép sang text trong SQL để không lệch ngày theo múi giờ của tiến trình.
export function createMyReminderRepository(
  db: Database,
  masterKeys: HealthMasterKeyRing,
): MyReminderRepository {
  return {
    load: (familyId, reminderId) =>
      withFamilyScope(db, familyId, async (tx) => {
        const [row] = await tx
          .select({
            id: reminders.id,
            date: sql<string>`${reminders.date}::text`,
            slot: reminders.slot,
            scheduledAt: reminders.scheduledAt,
            medications: reminders.medications,
            profileId: reminders.healthProfileId,
            profileName: healthProfiles.displayName,
            consentStatus: healthProfiles.consentStatus,
          })
          .from(reminders)
          .innerJoin(healthProfiles, eq(healthProfiles.id, reminders.healthProfileId))
          .where(and(eq(reminders.id, reminderId), eq(reminders.familyId, familyId)));
        if (!row) return null;
        const crypto = await loadFamilyEnvelopeCrypto(tx, masterKeys, familyId);
        const assigned = await listEffectiveRecipientIds(tx, familyId, row.profileId, masterKeys);
        const { consentStatus, scheduledAt, medications, profileName, ...reminder } = row;
        const confirmations = await listDoseConfirmations(tx, familyId, row.profileId, row.date, crypto);
        return {
          reminder: {
            ...reminder,
            profileName: openProfileText(crypto, familyId, row.profileId, 'display_name', profileName),
            scheduledAt: scheduledAt.toISOString(),
            medications: crypto.openJson<StoredReminderMedication[]>(
              {
                familyId: familyId.toLowerCase(),
                ownerId: row.profileId.toLowerCase(),
                table: 'reminders',
                rowId: row.id.toLowerCase(),
                column: 'medications',
              },
              medications as string,
            ),
            consentConfirmed: consentStatus === 'confirmed',
            confirmation: confirmations.find((c) => c.slot === row.slot) ?? null,
          },
          familyAccounts: await listFamilyAccounts(tx, familyId),
          assignedAccountIds: assigned,
        };
      }),
  };
}
