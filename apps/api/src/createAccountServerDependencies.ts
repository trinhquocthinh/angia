import { randomBytes } from 'node:crypto';
import type { PgBoss } from 'pg-boss';
import { createAccountEmails } from '@src/features/account/infrastructure/createAccountEmails.js';
import { createAccountRegistrationUnitOfWork } from '@src/features/account/infrastructure/createAccountRegistrationUnitOfWork.js';
import { createEmailPasswordResets } from '@src/features/account/infrastructure/createEmailPasswordResets.js';
import { createGoogleIdentityStore } from '@src/features/account/infrastructure/createGoogleIdentityStore.js';
import { createInvitationVerifier } from '@src/features/account/infrastructure/createInvitationVerifier.js';
import { createLegalVersions } from '@src/features/account/infrastructure/createLegalVersions.js';
import { createLocalCredentialEnrollments } from '@src/features/account/infrastructure/createLocalCredentialEnrollments.js';
import { createLocalCredentialLookup } from '@src/features/account/infrastructure/createLocalCredentialLookup.js';
import { createLocalLoginSessions } from '@src/features/account/infrastructure/createLocalLoginSessions.js';
import { createLocalPasswordChanges } from '@src/features/account/infrastructure/createLocalPasswordChanges.js';
import { createPasswordResetDependencies } from '@src/features/account/infrastructure/createPasswordResetDependencies.js';
import { createProfileLinkVerifier } from '@src/features/account/infrastructure/createProfileLinkVerifier.js';
import { createRegistrationGate } from '@src/features/account/infrastructure/createRegistrationGate.js';
import { createProfileLinkTokenCodec } from '@src/features/profileLinks/infrastructure/createProfileLinkTokenCodec.js';
import type { SessionRepository } from '@src/shared/auth/application/ports.js';
import { createOpenIdClient } from '@src/shared/auth/infrastructure/createOpenIdClient.js';
import type { ApiConfig } from '@src/shared/config/loadApiConfig.js';
import type { Database } from '@src/shared/db/createDatabase.js';
import type { IdentityProvider, PasswordHasher } from '@src/shared/identity/application/ports.js';
import type { RateLimitDependencies } from '@src/shared/rateLimit/application/ports.js';
import { createTrustedProxyClientIp } from '@src/shared/rateLimit/infrastructure/createTrustedProxyClientIp.js';
import { createRegistrationSecurity } from '@src/shared/registration/infrastructure/createRegistrationSecurity.js';
import { assertRegistrationQuota } from '@src/shared/registration/infrastructure/assertRegistrationQuota.js';

function buildGoogleOidc(config: ApiConfig) {
  if (!config.GOOGLE_CLIENT_ID || !config.GOOGLE_CLIENT_SECRET || !config.GOOGLE_REDIRECT_URI) return null;
  return createOpenIdClient({
    issuerUrl: config.GOOGLE_ISSUER_URL,
    clientId: config.GOOGLE_CLIENT_ID,
    clientSecret: config.GOOGLE_CLIENT_SECRET,
    redirectUri: config.GOOGLE_REDIRECT_URI,
  });
}

// Tách lắp ráp account (bao gồm Google OIDC) để composition root server.ts giữ giới hạn dòng.
export function createAccountServerDependencies(input: {
  db: Database;
  boss: PgBoss;
  config: ApiConfig;
  hasher: PasswordHasher;
  identity: IdentityProvider;
  sessions: SessionRepository;
  rateLimit: RateLimitDependencies;
  hashUsername: (usernameNormalized: string) => string;
}) {
  const { db, boss, config, hasher, identity, sessions, rateLimit, hashUsername } = input;
  const profileLinkVerifier = createProfileLinkVerifier(
    db,
    createProfileLinkTokenCodec(config.SESSION_COOKIE_SECRET),
  );

  return {
    registrationSecurity: createRegistrationSecurity(
      db,
      config.REGISTRATION_POW_SECRET,
      config.USERNAME_HASH_SECRET,
    ),
    registrationCheck: (ipHash: string) => assertRegistrationQuota(db, ipHash),
    clientIp: createTrustedProxyClientIp(config.TRUSTED_PROXY_CIDRS),
    rateLimit,
    accounts: createAccountRegistrationUnitOfWork(db, hashUsername, profileLinkVerifier),
    gate: createRegistrationGate(db),
    legalVersions: createLegalVersions(db, () => new Date()),
    invitationVerifier: createInvitationVerifier(db),
    profileLinkVerifier,
    hasher,
    identity,
    localLoginSessions: createLocalLoginSessions(db),
    passwords: createLocalPasswordChanges(db),
    emailPasswordResets: createEmailPasswordResets(
      db,
      boss,
      config.APP_BASE_URL,
      config.healthDataMasterKeys,
    ),
    emails: createAccountEmails(db, boss, config.APP_BASE_URL, config.healthDataMasterKeys),
    ...createPasswordResetDependencies(db),
    googleOidc: buildGoogleOidc(config),
    googleAccounts: createGoogleIdentityStore(db, profileLinkVerifier),
    lookupLocalCredential: createLocalCredentialLookup(db),
    enrollments: createLocalCredentialEnrollments(db),
    enrollmentEnabled: config.LOCAL_ENROLLMENT_ENABLED,
    sessions,
    generateToken: () => randomBytes(32).toString('base64url'),
    now: () => new Date(),
    appBaseUrl: config.APP_BASE_URL,
  };
}
