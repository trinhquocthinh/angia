import type { HealthMasterKeyRing } from '@angia/crypto';
import { and, eq, isNull } from 'drizzle-orm';
import {
  accounts,
  families,
  familyDeletionRequests,
  healthProfiles,
  profileLinkInvitations,
} from '@src/shared/db/schema/index.js';
import type { FamilyScopedTx } from '@src/shared/db/withFamilyScope.js';
import { openProfileText } from '@src/shared/crypto/healthProfileCrypto.js';
import { loadFamilyEnvelopeCrypto } from '@src/shared/crypto/loadFamilyEnvelopeCrypto.js';
import type { ProfileLinkStore } from '../application/ports.js';
import type { ProfileLinkClaims } from '../domain/ProfileLink.js';
import { listProfileLinks } from './listProfileLinks.js';

async function hasPendingDeletion(tx: FamilyScopedTx, familyId: string): Promise<boolean> {
  const [pending] = await tx
    .select({ id: familyDeletionRequests.id })
    .from(familyDeletionRequests)
    .where(and(eq(familyDeletionRequests.familyId, familyId), eq(familyDeletionRequests.status, 'pending')))
    .limit(1);
  return Boolean(pending);
}

async function lockAccountForLink(tx: FamilyScopedTx, familyId: string, id: string) {
  // SPEC-040 (E37-S4): chấp nhận tài khoản chưa thuộc nhà nào (familyId = null) hoặc cùng nhà; khác nhà -> null (404).
  const row = (
    await tx
      .select({
        id: accounts.id,
        displayName: accounts.displayName,
        healthProfileId: accounts.healthProfileId,
        familyId: accounts.familyId,
      })
      .from(accounts)
      .where(and(eq(accounts.id, id), isNull(accounts.deletedAt)))
      .for('update')
  )[0];
  if (!row || (row.familyId !== null && row.familyId !== familyId)) return null;
  return row;
}

async function lockProfileForLink(
  tx: FamilyScopedTx,
  familyId: string,
  id: string,
  masterKeys: HealthMasterKeyRing,
) {
  const row = (
    await tx
      .select({
        id: healthProfiles.id,
        displayName: healthProfiles.displayName,
        consentStatus: healthProfiles.consentStatus,
        consentWithdrawnAt: healthProfiles.consentWithdrawnAt,
      })
      .from(healthProfiles)
      .where(and(eq(healthProfiles.id, id), eq(healthProfiles.familyId, familyId)))
      .for('update')
  )[0];
  if (!row) return null;
  const crypto = await loadFamilyEnvelopeCrypto(tx, masterKeys, familyId);
  return { ...row, displayName: openProfileText(crypto, familyId, row.id, 'display_name', row.displayName) };
}

// Phần đọc/khóa của store; khóa hồ sơ trước link để các luồng không khóa chéo.
export function createProfileLinkReads(
  tx: FamilyScopedTx,
  familyId: string,
  masterKeys: HealthMasterKeyRing,
): Pick<
  ProfileLinkStore,
  | 'lockProfile'
  | 'findLinkedAccount'
  | 'lockInvitation'
  | 'lockAccount'
  | 'hasPendingDeletion'
  | 'lockFamilyForJoin'
  | 'accountName'
  | 'listProfileLinks'
> {
  const accountWhere = (id: string) => and(eq(accounts.id, id), eq(accounts.familyId, familyId));
  return {
    lockProfile: (id) => lockProfileForLink(tx, familyId, id, masterKeys),
    findLinkedAccount: async (profileId) =>
      (
        await tx
          .select({ id: accounts.id })
          .from(accounts)
          .where(and(eq(accounts.familyId, familyId), eq(accounts.healthProfileId, profileId)))
      )[0] ?? null,
    lockInvitation: (claims) => lockInvitation(tx, familyId, claims),
    lockAccount: (id) => lockAccountForLink(tx, familyId, id),
    hasPendingDeletion: () => hasPendingDeletion(tx, familyId),
    lockFamilyForJoin: async () => {
      const [family] = await tx
        .select({ id: families.id })
        .from(families)
        .where(eq(families.id, familyId))
        .for('update');
      if (!family) return 'not_found';
      return (await hasPendingDeletion(tx, familyId)) ? 'deletion_pending' : 'ok';
    },
    accountName: async (id) =>
      id
        ? ((await tx.select({ name: accounts.displayName }).from(accounts).where(accountWhere(id)))[0]
            ?.name ?? null)
        : null,
    listProfileLinks: () => listProfileLinks(tx, familyId, masterKeys),
  };
}

async function lockInvitation(tx: FamilyScopedTx, familyId: string, claims: ProfileLinkClaims) {
  return (
    (
      await tx
        .select({
          id: profileLinkInvitations.id,
          familyId: profileLinkInvitations.familyId,
          profileId: profileLinkInvitations.profileId,
          tokenHash: profileLinkInvitations.tokenHash,
          invitedByAccountId: profileLinkInvitations.invitedByAccountId,
          expiresAt: profileLinkInvitations.expiresAt,
          revokedAt: profileLinkInvitations.revokedAt,
          acceptedAt: profileLinkInvitations.acceptedAt,
        })
        .from(profileLinkInvitations)
        .where(
          and(
            eq(profileLinkInvitations.id, claims.invitationId),
            eq(profileLinkInvitations.profileId, claims.profileId),
            eq(profileLinkInvitations.familyId, familyId),
          ),
        )
        .for('update')
    )[0] ?? null
  );
}
