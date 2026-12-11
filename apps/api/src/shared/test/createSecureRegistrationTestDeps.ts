import type { Database } from '@src/shared/db/createDatabase.js';
import { createRegistrationSecurity } from '@src/shared/registration/infrastructure/createRegistrationSecurity.js';
import { assertRegistrationQuota } from '@src/shared/registration/infrastructure/assertRegistrationQuota.js';
import { createGoogleIdentityStore } from '@src/features/account/infrastructure/createGoogleIdentityStore.js';
import { createProfileLinkVerifier } from '@src/features/account/infrastructure/createProfileLinkVerifier.js';
import { createProfileLinkTokenCodec } from '@src/features/profileLinks/infrastructure/createProfileLinkTokenCodec.js';

export function createSecureRegistrationTestDeps(db: Database) {
  const profileLinkVerifier = createProfileLinkVerifier(
    db,
    createProfileLinkTokenCodec('test-only-invitation-cookie-secret-at-least-32-bytes'),
  );
  return {
    profileLinkVerifier,
    googleAccounts: createGoogleIdentityStore(db, profileLinkVerifier),
    registrationSecurity: createRegistrationSecurity(db, 'registration-integration-secret-32-characters'),
    registrationCheck: (ipHash: string) => assertRegistrationQuota(db, ipHash),
  };
}
