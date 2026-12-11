import type { ProfileLinkDependencies, ProfileLinkStore } from './ports.js';
import type { LinkDecision, ProfileLinkOutcome } from '../domain/ProfileLink.js';
import { decideLinkConsent } from '../domain/decideLinkConsent.js';
import { findActiveProfileLink } from './findActiveProfileLink.js';

interface ProfileLinkReceipt {
  outcome: 'linked' | 'declined';
  profileId: string;
  profileName: string;
  consentStatus: 'pending' | 'invited' | 'declined' | 'confirmed' | 'withdrawn';
}

async function finalizeAcceptedLink(
  store: ProfileLinkStore,
  accountId: string,
  profileId: string,
  at: Date,
): Promise<void> {
  await store.linkAccount(accountId, profileId);
  await store.clearReminderRecipients(profileId);
  await store.recordLinkEvent({
    profileId,
    action: 'link',
    actorAccountId: accountId,
    actorRole: 'invitee',
    fromAccountId: null,
    toAccountId: accountId,
    at,
  });
}

export async function acceptProfileLink(
  deps: ProfileLinkDependencies,
  token: string,
  accountId: string,
  decision: LinkDecision,
  sessionFamilyId: string | null = null,
): Promise<ProfileLinkOutcome<ProfileLinkReceipt>> {
  const claims = deps.codec.verify(token);
  if (!claims) return { ok: false, code: 'ERR_NOT_FOUND' };
  if (sessionFamilyId !== null && sessionFamilyId !== claims.familyId)
    return { ok: false, code: 'ERR_NOT_FOUND' };
  return deps.repository.withFamily(claims.familyId, async (store) => {
    const at = deps.now();
    const shouldLockFamily = decision === 'accepted' && sessionFamilyId === null;
    const active = await findActiveProfileLink(
      store,
      deps.codec,
      claims,
      token,
      accountId,
      at,
      shouldLockFamily ? () => store.lockFamilyForJoin() : undefined,
    );
    if (active === 'deletion_pending') return { ok: false, code: 'ERR_DELETION_PENDING' };
    if (!active) return { ok: false, code: 'ERR_NOT_FOUND' };
    const { profile, account, invitation } = active;
    if (account.healthProfileId || (await store.findLinkedAccount(profile.id)))
      return { ok: false, code: 'ERR_PROFILE_ALREADY_LINKED' };
    if (decision === 'accepted' && account.familyId === null) {
      if (!shouldLockFamily) {
        const familyState = await store.lockFamilyForJoin();
        if (familyState === 'deletion_pending') return { ok: false, code: 'ERR_DELETION_PENDING' };
        if (familyState === 'not_found') return { ok: false, code: 'ERR_NOT_FOUND' };
      }
      await store.joinFamily(account.id, claims.role);
    }
    const patch = decideLinkConsent(profile, decision, account, at);
    if (patch) await store.applyConsent(profile.id, patch, at);
    await store.markDecided(invitation.id, account.id, decision, at);
    await store.revokeConsentInvitations(profile.id, at);
    if (decision === 'accepted') await finalizeAcceptedLink(store, account.id, profile.id, at);
    return {
      ok: true,
      value: {
        outcome: decision === 'accepted' ? 'linked' : 'declined',
        profileId: profile.id,
        profileName: profile.displayName,
        consentStatus: patch?.consentStatus ?? profile.consentStatus,
      },
    };
  });
}
