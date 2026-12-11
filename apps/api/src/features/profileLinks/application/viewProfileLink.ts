import type { ProfileLinkDependencies } from './ports.js';
import type { ProfileLinkOutcome, ProfileLinkRole } from '../domain/ProfileLink.js';
import { findActiveProfileLink } from './findActiveProfileLink.js';

interface ProfileLinkView {
  profileName: string;
  inviterName: string | null;
  expiresAt: Date;
  canAccept: boolean;
  reason: 'account_already_linked' | 'profile_already_linked' | null;
  consentNote: 'withdrawn_before' | null;
  role: ProfileLinkRole;
  willJoinFamily: boolean;
}
export async function viewProfileLink(
  deps: ProfileLinkDependencies,
  token: string,
  accountId: string,
  sessionFamilyId: string | null = null,
): Promise<ProfileLinkOutcome<ProfileLinkView, 'ERR_NOT_FOUND' | 'ERR_DELETION_PENDING'>> {
  const claims = deps.codec.verify(token);
  if (!claims) return { ok: false, code: 'ERR_NOT_FOUND' };
  if (sessionFamilyId !== null && sessionFamilyId !== claims.familyId)
    return { ok: false, code: 'ERR_NOT_FOUND' };
  return deps.repository.withFamily(claims.familyId, async (store) => {
    const active = await findActiveProfileLink(store, deps.codec, claims, token, accountId, deps.now());
    if (active === 'deletion_pending') return { ok: false, code: 'ERR_DELETION_PENDING' };
    if (!active) return { ok: false, code: 'ERR_NOT_FOUND' };
    const willJoinFamily = active.account.familyId === null;
    if (willJoinFamily && (await store.hasPendingDeletion())) {
      return { ok: false, code: 'ERR_DELETION_PENDING' };
    }
    const reason = active.account.healthProfileId
      ? 'account_already_linked'
      : (await store.findLinkedAccount(claims.profileId))
        ? 'profile_already_linked'
        : null;
    return {
      ok: true,
      value: {
        profileName: active.profile.displayName,
        inviterName: await store.accountName(active.invitation.invitedByAccountId),
        expiresAt: active.invitation.expiresAt,
        canAccept: reason === null,
        reason,
        consentNote: active.profile.consentWithdrawnAt ? 'withdrawn_before' : null,
        role: claims.role,
        willJoinFamily,
      },
    };
  });
}
