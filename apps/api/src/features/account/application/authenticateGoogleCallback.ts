import { computeSessionExpiry } from '@src/shared/auth/domain/computeSessionExpiry.js';
import type { PendingLogin } from '@src/shared/auth/application/ports.js';
import type { IdentityClaims } from '@src/shared/auth/domain/IdentityClaims.js';
import { normalizeEmail } from '../domain/normalizeEmail.js';
import type { AuthenticateGoogleCallbackDeps, PendingGoogleSignup } from './googleAuthPorts.js';

export type GoogleCallbackOutcome =
  | { kind: 'logged_in'; accountId: string; session: { sessionId: string; expiresAt: Date } }
  | { kind: 'needs_signup'; signup: PendingGoogleSignup }
  | { kind: 'locked' }
  | { kind: 'failed'; reason: string };

function resolveGoogleDisplayName(claims: IdentityClaims, emailNormalized: string): string {
  const fromName = claims.name?.trim();
  if (fromName) return fromName.slice(0, 80);
  const localPart = emailNormalized.split('@')[0]?.trim();
  return (localPart || 'Thành viên AN GIA').slice(0, 80);
}

export async function authenticateGoogleCallback(
  deps: AuthenticateGoogleCallbackDeps,
  callbackParams: URLSearchParams,
  pending: PendingLogin,
): Promise<GoogleCallbackOutcome> {
  const claims = await deps.googleOidc.exchangeCode(callbackParams, pending);
  if (!claims.subject.trim()) return { kind: 'failed', reason: 'google_missing_sub' };
  if (claims.emailVerified !== true) return { kind: 'failed', reason: 'google_email_unverified' };
  const emailNormalized = claims.email ? normalizeEmail(claims.email) : null;
  if (!emailNormalized) return { kind: 'failed', reason: 'google_email_invalid' };

  const match = await deps.googleAccounts.findOrLink({
    googleSubject: claims.subject,
    emailNormalized,
  });
  if (match.kind === 'locked') return { kind: 'locked' };
  if (match.kind === 'conflict') return { kind: 'failed', reason: 'google_subject_conflict' };
  if (match.kind === 'not_found') {
    return {
      kind: 'needs_signup',
      signup: {
        googleSubject: claims.subject,
        email: emailNormalized,
        displayName: resolveGoogleDisplayName(claims, emailNormalized),
      },
    };
  }
  const expiresAt = computeSessionExpiry(deps.now());
  const session = await deps.sessions.create({
    accountId: match.accountId,
    csrfToken: deps.generateToken(),
    expiresAt,
    authMethod: 'google',
  });
  return { kind: 'logged_in', accountId: match.accountId, session: { sessionId: session.id, expiresAt } };
}
