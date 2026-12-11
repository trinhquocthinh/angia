import type { HealthMasterKeyRing } from '@angia/crypto';
import { readHouseholdMembers } from './readHouseholdMembers.js';
import { canUnlinkStoredProfile } from '@src/features/profiles/guardians/infrastructure/canUnlinkStoredProfile.js';
import { revokeMemberOwnershipOffers } from './revokeMemberOwnershipOffers.js';
import { and, eq } from 'drizzle-orm';
import { lockFamilyMemberChange } from '@src/shared/auth/infrastructure/lockFamilyMemberChange.js';
import type { Database } from '@src/shared/db/createDatabase.js';
import { accounts, reminderRecipients } from '@src/shared/db/schema/index.js';
import { writeAdminAuditEvent } from '@src/shared/audit/writeAdminAuditEvent.js';
import { withFamilyScope } from '@src/shared/db/withFamilyScope.js';
import { reconcileFamilyTodayReminders } from '@src/features/reminders/infrastructure/reconcileProfileTodayReminders.js';
import type { HouseholdMembershipRepository } from '../application/membershipPorts.js';
import { releaseMemberGuardians } from './releaseMemberGuardians.js';
import { removeStoredHouseholdMember } from './removeStoredHouseholdMember.js';

export function createHouseholdMembershipRepository(
  db: Database,
  masterKeys: HealthMasterKeyRing,
): HouseholdMembershipRepository {
  return {
    list: (actor) => withFamilyScope(db, actor.familyId, (tx) => readHouseholdMembers(tx, actor)),
    change: (actor, targetId, change) =>
      withFamilyScope(db, actor.familyId, async (tx) => {
        const permission = await lockFamilyMemberChange(tx, actor, targetId);
        if (!permission.ok) return permission;
        const { target } = permission;
        if (
          change.action === 'remove' &&
          target.healthProfileId &&
          !(await canUnlinkStoredProfile(tx, actor.familyId, target.healthProfileId, masterKeys))
        )
          return { ok: false, code: 'ERR_VALIDATION' };
        const affectedProfiles: string[] = [];
        if (change.action === 'remove' || change.role === 'member') {
          const guardians = await releaseMemberGuardians(tx, actor.familyId, targetId, masterKeys);
          if (!guardians.ok) return guardians;
          affectedProfiles.push(...guardians.releasedProfileIds);
          const recipientRows = await tx
            .select({ id: reminderRecipients.healthProfileId })
            .from(reminderRecipients)
            .where(
              and(
                eq(reminderRecipients.familyId, actor.familyId),
                eq(reminderRecipients.accountId, targetId),
              ),
            );
          affectedProfiles.push(...recipientRows.map((row) => row.id));
        }
        if (change.action === 'remove' && target.healthProfileId)
          affectedProfiles.push(target.healthProfileId);
        if (change.action === 'remove' || change.role === 'member')
          await revokeMemberOwnershipOffers(tx, actor.familyId, targetId, actor.accountId);
        const at = new Date();
        if (change.action === 'remove') await removeStoredHouseholdMember(tx, actor, target, at);
        else await tx.update(accounts).set({ familyRole: change.role }).where(eq(accounts.id, targetId));
        if (affectedProfiles.length > 0)
          await reconcileFamilyTodayReminders(tx, actor.familyId, affectedProfiles, masterKeys, at);
        await writeAdminAuditEvent(tx, {
          actorAccountId: actor.accountId,
          familyId: actor.familyId,
          targetAccountId: targetId,
          ...(target.healthProfileId ? { targetProfileId: target.healthProfileId } : {}),
          action: change.action === 'remove' ? 'member_removed' : 'member_role_changed',
        });
        return { ok: true };
      }),
  };
}
