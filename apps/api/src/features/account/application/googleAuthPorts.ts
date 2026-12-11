import type { OidcClient, SessionRepository } from '@src/shared/auth/application/ports.js';
import type {
  CurrentLegalVersions,
  InvitationVerifier,
  LegalVersions,
  LocalAccountSession,
  ProfileLinkVerifier,
  RegistrationGate,
} from './ports.js';

export interface PendingGoogleSignup {
  googleSubject: string;
  email: string;
  displayName: string;
}

export type GoogleFindOrLinkResult =
  { kind: 'matched'; accountId: string } | { kind: 'locked' } | { kind: 'conflict' } | { kind: 'not_found' };

type GoogleSignupWriteFailure =
  | {
      ok: false;
      code:
        | 'ERR_REGISTRATION_CLOSED'
        | 'ERR_NOT_FOUND'
        | 'ERR_DELETION_PENDING'
        | 'ERR_ACCOUNT_LOCKED'
        | 'ERR_EMAIL_TAKEN';
    }
  | { ok: false; code: 'ERR_LEGAL_VERSION_OUTDATED'; details: { current: CurrentLegalVersions } };

export type GoogleSignupRecordOutcome =
  | { ok: true; account: { id: string; displayName: string; familyId: string | null } }
  | GoogleSignupWriteFailure;

export interface GoogleIdentityStore {
  findOrLink(input: { googleSubject: string; emailNormalized: string }): Promise<GoogleFindOrLinkResult>;
  register(input: {
    registrationIpHash?: string;
    googleSubject: string;
    emailNormalized: string;
    displayName: string;
    invitationToken?: string | undefined;
    profileLinkToken?: string | undefined;
    legalAcceptance: CurrentLegalVersions;
  }): Promise<GoogleSignupRecordOutcome>;
}

export interface AuthenticateGoogleCallbackDeps {
  googleOidc: Pick<OidcClient, 'exchangeCode'>;
  googleAccounts: Pick<GoogleIdentityStore, 'findOrLink'>;
  sessions: Pick<SessionRepository, 'create'>;
  generateToken: () => string;
  now: () => Date;
}

export interface CompleteGoogleSignupDeps {
  gate: RegistrationGate;
  legalVersions: LegalVersions;
  invitationVerifier: InvitationVerifier;
  profileLinkVerifier?: ProfileLinkVerifier;
  googleAccounts: Pick<GoogleIdentityStore, 'register'>;
  sessions: Pick<SessionRepository, 'create'>;
  generateToken: () => string;
  now: () => Date;
}

export type CompleteGoogleSignupOutcome =
  | {
      ok: true;
      value: {
        account: { id: string; displayName: string; familyId: string | null };
        session: LocalAccountSession;
      };
    }
  | { ok: false; code: 'ERR_VALIDATION'; details: { field: string } }
  | GoogleSignupWriteFailure;
