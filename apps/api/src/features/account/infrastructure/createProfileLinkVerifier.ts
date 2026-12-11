import { and, eq, gt, isNull } from 'drizzle-orm';
import type { ProfileLinkTokenCodec } from '@src/features/profileLinks/application/ports.js';
import type { Database } from '@src/shared/db/createDatabase.js';
import { accounts, familyDeletionRequests, profileLinkInvitations } from '@src/shared/db/schema/index.js';
import { withFamilyScope } from '@src/shared/db/withFamilyScope.js';
import type { ProfileLinkVerifier } from '../application/ports.js';

// SPEC-059 / SPEC-060a / SPEC-074: kiểm tra profileLinkToken còn hiệu lực để mở đăng ký khi công tắc tắt (không tiêu thụ).
export function createProfileLinkVerifier(
  db: Database,
  codec: ProfileLinkTokenCodec,
  now: () => Date = () => new Date(),
): ProfileLinkVerifier {
  return {
    async verifyActive(token: string): Promise<boolean> {
      const claims = codec.verify(token);
      if (!claims) return false;
      const hash = codec.hash(token);
      return withFamilyScope(db, claims.familyId, async (tx) => {
        const [invitation] = await tx
          .select({ id: profileLinkInvitations.id })
          .from(profileLinkInvitations)
          .where(
            and(
              eq(profileLinkInvitations.id, claims.invitationId),
              eq(profileLinkInvitations.familyId, claims.familyId),
              eq(profileLinkInvitations.profileId, claims.profileId),
              eq(profileLinkInvitations.tokenHash, hash),
              isNull(profileLinkInvitations.revokedAt),
              isNull(profileLinkInvitations.acceptedAt),
              gt(profileLinkInvitations.expiresAt, now()),
            ),
          )
          .limit(1);
        if (!invitation) return false;
        const [linked] = await tx
          .select({ id: accounts.id })
          .from(accounts)
          .where(and(eq(accounts.familyId, claims.familyId), eq(accounts.healthProfileId, claims.profileId)))
          .limit(1);
        if (linked) return false;
        const [deleting] = await tx
          .select({ id: familyDeletionRequests.id })
          .from(familyDeletionRequests)
          .where(
            and(
              eq(familyDeletionRequests.familyId, claims.familyId),
              eq(familyDeletionRequests.status, 'pending'),
            ),
          )
          .limit(1);
        return !deleting;
      });
    },
  };
}
