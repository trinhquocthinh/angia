import { listStoredProfiles } from './listStoredProfiles.js';
import { createProfileMeasurementStore } from './createProfileMeasurementStore.js';
import type { HealthMasterKeyRing } from '@angia/crypto';
import { createProfileGuardianStore } from '../guardians/infrastructure/createProfileGuardianStore.js';
import { createProfileConsentStore } from './createProfileConsentStore.js';
import { PURGE_PROFILE_OBJECTS_DELAY_SECONDS, PURGE_PROFILE_OBJECTS_QUEUE } from '@angia/contracts';
import { and, asc, eq, isNull, or, sql } from 'drizzle-orm';
import type { PgBoss } from 'pg-boss';
import {
  accounts,
  dataExports,
  healthProfiles,
  reminderRecipients,
  removedMemberWindows,
} from '@src/shared/db/schema/index.js';
import type { FamilyScopedTx } from '@src/shared/db/withFamilyScope.js';
import { loadFamilyEnvelopeCrypto } from '@src/shared/crypto/loadFamilyEnvelopeCrypto.js';
import { toPgBossDb } from '@src/shared/queue/toPgBossDb.js';
import type { ProfileStore } from '../application/ports.js';
import { insertStoredProfile, toHealthProfile, updateStoredProfile } from './profileRowMapper.js';

async function deleteProfileWithExports(tx: FamilyScopedTx, familyId: string, id: string): Promise<void> {
  await tx
    .delete(dataExports)
    .where(
      or(
        eq(dataExports.profileId, id),
        and(
          isNull(dataExports.profileId),
          sql`(EXISTS (SELECT 1 FROM accounts a WHERE a.id = ${dataExports.accountId} AND a.family_id = ${familyId} AND a.health_profile_id = ${id}) OR EXISTS (SELECT 1 FROM removed_member_windows w WHERE w.account_id = ${dataExports.accountId} AND w.family_id = ${familyId} AND w.health_profile_id = ${id}))`,
        ),
      ),
    );
  await tx
    .update(removedMemberWindows)
    .set({ healthProfileId: null })
    .where(and(eq(removedMemberWindows.familyId, familyId), eq(removedMemberWindows.healthProfileId, id)));
  await tx
    .delete(healthProfiles)
    .where(and(eq(healthProfiles.id, id), eq(healthProfiles.familyId, familyId)));
}

// Mọi thao tác dùng transaction đã có SET LOCAL app.family_id; bộ lọc bổ sung phòng thủ theo chiều sâu.
export function createProfileStore(
  tx: FamilyScopedTx,
  familyId: string,
  boss: PgBoss,
  masterKeys: HealthMasterKeyRing,
  now: () => Date = () => new Date(),
): ProfileStore {
  const sameAccount = (id: string) => and(eq(accounts.id, id), eq(accounts.familyId, familyId));
  const sameProfile = (id: string) => and(eq(healthProfiles.id, id), eq(healthProfiles.familyId, familyId));
  const cryptoFor = () => loadFamilyEnvelopeCrypto(tx, masterKeys, familyId);
  return {
    ...createProfileMeasurementStore(tx, familyId, cryptoFor),
    ...createProfileConsentStore(tx, familyId, masterKeys, now),
    ...createProfileGuardianStore(tx, familyId, masterKeys, now),
    addCreatorReminderRecipient: async (profileId, actorId) => {
      await tx
        .insert(reminderRecipients)
        .values({ familyId, healthProfileId: profileId, accountId: actorId })
        .onConflictDoNothing();
    },
    listProfiles: () => listStoredProfiles(tx, familyId, cryptoFor),
    listLinkableAccounts: () =>
      tx
        .select({ id: accounts.id, displayName: accounts.displayName })
        .from(accounts)
        .where(and(eq(accounts.familyId, familyId), isNull(accounts.healthProfileId)))
        .orderBy(asc(accounts.displayName), asc(accounts.id)),
    lockAccount: async (id) =>
      (
        await tx
          .select({
            id: accounts.id,
            displayName: accounts.displayName,
            healthProfileId: accounts.healthProfileId,
          })
          .from(accounts)
          .where(sameAccount(id))
          .for('update')
      )[0] ?? null,
    insertProfile: async (input, receipt) =>
      insertStoredProfile(tx, familyId, await cryptoFor(), input, receipt),
    linkAccount: async (id, profileId) => {
      await tx.update(accounts).set({ healthProfileId: profileId }).where(sameAccount(id));
    },
    lockProfile: async (id) => {
      const row = (await tx.select().from(healthProfiles).where(sameProfile(id)).for('update'))[0];
      return row ? toHealthProfile(row, await cryptoFor()) : null;
    },
    updateProfile: async (id, patch) => updateStoredProfile(tx, familyId, await cryptoFor(), id, patch),
    // FK ON DELETE CASCADE xóa mọi dữ liệu phụ thuộc; xóa gói xuất liên quan và gỡ tham chiếu cửa sổ trước khi xóa hồ sơ.
    deleteProfile: (id) => deleteProfileWithExports(tx, familyId, id),
    // Cùng transaction: COMMIT thì job chắc chắn có, rollback thì không (SPEC-007).
    enqueuePurge: async (job) => {
      const jobId = await boss.send(PURGE_PROFILE_OBJECTS_QUEUE, job, {
        db: toPgBossDb(tx),
        startAfter: PURGE_PROFILE_OBJECTS_DELAY_SECONDS,
      });
      if (!jobId) throw new Error('Không tạo được việc dọn ảnh hồ sơ');
    },
  };
}
