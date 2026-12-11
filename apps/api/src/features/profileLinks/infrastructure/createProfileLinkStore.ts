import type { HealthMasterKeyRing } from '@angia/crypto';
import { canUnlinkStoredProfile } from '@src/features/profiles/guardians/infrastructure/canUnlinkStoredProfile.js';
import { and, eq, isNull } from 'drizzle-orm';
import { accounts, healthProfiles, profileLinkInvitations } from '@src/shared/db/schema/index.js';
import { sealProfileText } from '@src/shared/crypto/healthProfileCrypto.js';
import { loadFamilyEnvelopeCrypto } from '@src/shared/crypto/loadFamilyEnvelopeCrypto.js';
import { writeAdminAuditEvent } from '@src/shared/audit/writeAdminAuditEvent.js';
import { reconcileProfileTodayReminders } from '@src/features/reminders/infrastructure/reconcileProfileTodayReminders.js';
import { createProfileLinkReads } from './createProfileLinkReads.js';
import { createProfileLinkEffects } from './createProfileLinkEffects.js';
import type { FamilyScopedTx } from '@src/shared/db/withFamilyScope.js';
import type { ConsentPatch } from '../domain/ProfileLink.js';
import type { ProfileLinkStore } from '../application/ports.js';

async function persistLinkConsent(
  tx: FamilyScopedTx,
  familyId: string,
  profileId: string,
  patch: ConsentPatch,
  masterKeys: HealthMasterKeyRing,
  at?: Date,
) {
  const sealed =
    patch.consentStatus === 'confirmed'
      ? {
          ...patch,
          consentRespondentName: sealProfileText(
            await loadFamilyEnvelopeCrypto(tx, masterKeys, familyId),
            familyId,
            profileId,
            'consent_respondent_name',
            patch.consentRespondentName,
          ),
        }
      : patch;
  await tx
    .update(healthProfiles)
    .set(sealed)
    .where(and(eq(healthProfiles.id, profileId), eq(healthProfiles.familyId, familyId)));
  if (patch.consentStatus === 'withdrawn') {
    await reconcileProfileTodayReminders(tx, familyId, profileId, masterKeys, at);
  }
}

// Chạy trong withFamilyScope; mọi truy vấn lọc thêm theo familyId (phòng thủ theo chiều sâu).
export function createProfileLinkStore(
  tx: FamilyScopedTx,
  familyId: string,
  masterKeys: HealthMasterKeyRing,
): ProfileLinkStore {
  const accountWhere = (id: string) => and(eq(accounts.id, id), eq(accounts.familyId, familyId));
  const pendingLinks = (profileId: string) =>
    and(
      eq(profileLinkInvitations.familyId, familyId),
      eq(profileLinkInvitations.profileId, profileId),
      isNull(profileLinkInvitations.revokedAt),
      isNull(profileLinkInvitations.acceptedAt),
    );
  return {
    ...createProfileLinkReads(tx, familyId, masterKeys),
    ...createProfileLinkEffects(tx, familyId, masterKeys),
    canUnlinkProfile: (id) => canUnlinkStoredProfile(tx, familyId, id, masterKeys),
    revokePending: async (profileId, at) => {
      await tx.update(profileLinkInvitations).set({ revokedAt: at }).where(pendingLinks(profileId));
    },
    insertInvitation: async (invitation) => {
      await tx.insert(profileLinkInvitations).values(invitation);
    },
    markDecided: async (invitationId, accountId, decision, at) => {
      await tx
        .update(profileLinkInvitations)
        .set({ decision, acceptedAt: at, acceptedByAccountId: accountId })
        .where(
          and(eq(profileLinkInvitations.id, invitationId), eq(profileLinkInvitations.familyId, familyId)),
        );
    },
    applyConsent: (profileId, patch, at) =>
      persistLinkConsent(tx, familyId, profileId, patch, masterKeys, at),
    linkAccount: async (accountId, profileId) => {
      await tx.update(accounts).set({ healthProfileId: profileId }).where(accountWhere(accountId));
    },
    joinFamily: async (accountId, role) => {
      await tx
        .update(accounts)
        .set({ familyId, familyRole: role })
        .where(and(eq(accounts.id, accountId), isNull(accounts.familyId)));
      await writeAdminAuditEvent(tx, {
        actorAccountId: accountId,
        familyId,
        targetAccountId: accountId,
        action: 'invitation_accepted',
      });
    },
    unlinkAccount: async (accountId) => {
      await tx.update(accounts).set({ healthProfileId: null }).where(accountWhere(accountId));
    },
  };
}
