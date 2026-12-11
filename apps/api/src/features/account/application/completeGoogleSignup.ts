import type { CompleteGoogleSignupRequest } from '@angia/contracts';
import { computeSessionExpiry } from '@src/shared/auth/domain/computeSessionExpiry.js';
import type {
  CompleteGoogleSignupDeps,
  CompleteGoogleSignupOutcome,
  PendingGoogleSignup,
} from './googleAuthPorts.js';

function validateInput(input: CompleteGoogleSignupRequest) {
  if (input.ageConfirmed !== true) {
    return { ok: false, code: 'ERR_VALIDATION', details: { field: 'ageConfirmed' } } as const;
  }
  const displayName = input.displayName.trim();
  if (displayName.length < 1 || displayName.length > 80) {
    return { ok: false, code: 'ERR_VALIDATION', details: { field: 'displayName' } } as const;
  }
  const invitationToken = input.invitationToken?.trim() || undefined;
  const profileLinkToken = input.profileLinkToken?.trim() || undefined;
  return { ok: true, displayName, invitationToken, profileLinkToken } as const;
}

export async function completeGoogleSignup(
  deps: CompleteGoogleSignupDeps,
  pending: PendingGoogleSignup,
  input: CompleteGoogleSignupRequest,
  registrationIpHash?: string,
): Promise<CompleteGoogleSignupOutcome> {
  const validated = validateInput(input);
  if (!validated.ok) return validated;

  const isOpen = await deps.gate.isOpen();
  const invitation = validated.invitationToken
    ? await deps.invitationVerifier.verify(validated.invitationToken)
    : null;
  const hasValidProfileLink =
    !isOpen && !invitation && validated.profileLinkToken && deps.profileLinkVerifier
      ? await deps.profileLinkVerifier.verifyActive(validated.profileLinkToken)
      : false;
  if (!isOpen && !invitation && !hasValidProfileLink) return { ok: false, code: 'ERR_REGISTRATION_CLOSED' };
  if (validated.invitationToken && !invitation) return { ok: false, code: 'ERR_NOT_FOUND' };

  const currentLegal = await deps.legalVersions.current();
  if (
    input.legalAcceptance.termsVersionId !== currentLegal.termsVersionId ||
    input.legalAcceptance.privacyVersionId !== currentLegal.privacyVersionId
  ) {
    return { ok: false, code: 'ERR_LEGAL_VERSION_OUTDATED', details: { current: currentLegal } };
  }

  const created = await deps.googleAccounts.register({
    ...(registrationIpHash ? { registrationIpHash } : {}),
    googleSubject: pending.googleSubject,
    emailNormalized: pending.email,
    displayName: validated.displayName,
    invitationToken: validated.invitationToken,
    profileLinkToken: validated.profileLinkToken,
    legalAcceptance: currentLegal,
  });
  if (!created.ok) return created;

  const csrfToken = deps.generateToken();
  const expiresAt = computeSessionExpiry(deps.now());
  const sessionRow = await deps.sessions.create({
    accountId: created.account.id,
    csrfToken,
    expiresAt,
    authMethod: 'google',
  });
  return {
    ok: true,
    value: {
      account: created.account,
      session: { sessionId: sessionRow.id, csrfToken, expiresAt },
    },
  };
}
