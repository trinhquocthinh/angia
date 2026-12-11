import type { HealthMasterKeyRing } from '@angia/crypto';
import { revokeMemberOwnershipOffers } from './revokeMemberOwnershipOffers.js';
import { and, eq } from 'drizzle-orm';
import type { PgBoss } from 'pg-boss';
import {
  accounts,
  pushSubscriptions,
  reminderRecipients,
  removedMemberWindows,
} from '@src/shared/db/schema/index.js';
import type { FamilyScopedTx } from '@src/shared/db/withFamilyScope.js';
import { writeAdminAuditEvent } from '@src/shared/audit/writeAdminAuditEvent.js';
import { reconcileFamilyTodayReminders } from '@src/features/reminders/infrastructure/reconcileProfileTodayReminders.js';
import { createProfileStore } from '../../profiles/infrastructure/createProfileStore.js';
import type { HouseholdLeaveInput, HouseholdLeaveResult } from '../application/leavePorts.js';
import type { MembershipActor } from '../application/membershipPorts.js';
import { lockHouseholdLeave } from './lockHouseholdLeave.js';
import { releaseMemberGuardians } from './releaseMemberGuardians.js';

async function listRecipientProfileIds(tx: FamilyScopedTx, familyId: string, accountId: string) {
  const rows = await tx
    .select({ id: reminderRecipients.healthProfileId })
    .from(reminderRecipients)
    .where(and(eq(reminderRecipients.familyId, familyId), eq(reminderRecipients.accountId, accountId)));
  return rows.map((row) => row.id);
}

// SPEC-067 trong transaction có sẵn; xoá tài khoản (SPEC-073) gọi lại để rời nhà cùng transaction.
export async function leaveHouseholdInTx(
  tx: FamilyScopedTx,
  boss: PgBoss,
  actor: MembershipActor & { familyId: string },
  input: HouseholdLeaveInput,
  masterKeys: HealthMasterKeyRing,
): Promise<HouseholdLeaveResult> {
  const locked = await lockHouseholdLeave(tx, actor, input, masterKeys);
  if (!locked.ok) return locked;
  const profileId = locked.caller.healthProfileId;
  const store = createProfileStore(tx, actor.familyId, boss, masterKeys);
  if (profileId && !(await store.lockProfile(profileId)))
    throw new Error('Hồ sơ liên kết không thuộc nhà đã kiểm chứng');
  const guardians = await releaseMemberGuardians(tx, actor.familyId, actor.accountId, masterKeys);
  if (!guardians.ok) return guardians;
  const recipientProfileIds = await listRecipientProfileIds(tx, actor.familyId, actor.accountId);
  const affectedProfiles = [
    ...guardians.releasedProfileIds,
    ...recipientProfileIds,
    ...(profileId && input.ownProfileDisposition !== 'delete' ? [profileId] : []),
  ];
  await revokeMemberOwnershipOffers(tx, actor.familyId, actor.accountId, actor.accountId);
  const deletedProfileId = input.ownProfileDisposition === 'delete' ? profileId : null;
  if (deletedProfileId) {
    // Cửa sổ lịch sử giữ thời hạn nhưng không tham chiếu hồ sơ đã bị chủ thể xoá.
    await tx
      .update(removedMemberWindows)
      .set({ healthProfileId: null })
      .where(
        and(
          eq(removedMemberWindows.familyId, actor.familyId),
          eq(removedMemberWindows.healthProfileId, deletedProfileId),
        ),
      );
    await store.deleteProfile(deletedProfileId);
    await store.enqueuePurge({ familyId: actor.familyId, profileId: deletedProfileId });
  }
  await tx
    .delete(pushSubscriptions)
    .where(
      and(eq(pushSubscriptions.familyId, actor.familyId), eq(pushSubscriptions.accountId, actor.accountId)),
    );
  await tx
    .update(accounts)
    .set({ familyId: null, familyRole: null, healthProfileId: null })
    .where(and(eq(accounts.id, actor.accountId), eq(accounts.familyId, actor.familyId)));
  if (affectedProfiles.length > 0)
    await reconcileFamilyTodayReminders(tx, actor.familyId, affectedProfiles, masterKeys);
  await writeAdminAuditEvent(tx, {
    actorAccountId: actor.accountId,
    familyId: actor.familyId,
    targetAccountId: actor.accountId,
    ...(profileId ? { targetProfileId: profileId } : {}),
    action: 'member_left',
  });
  return { ok: true, ...(deletedProfileId ? { deletedProfileId } : {}) };
}
