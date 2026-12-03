import type { Database } from '@src/shared/db/createDatabase.js';
import { createRegistrationSecurity } from '@src/shared/registration/infrastructure/createRegistrationSecurity.js';
import { assertRegistrationQuota } from '@src/shared/registration/infrastructure/assertRegistrationQuota.js';
import { createGoogleIdentityStore } from '@src/features/account/infrastructure/createGoogleIdentityStore.js';

export function createSecureRegistrationTestDeps(db: Database) {
  return {
    googleAccounts: createGoogleIdentityStore(db),
    registrationSecurity: createRegistrationSecurity(db, 'registration-integration-secret-32-characters'),
    registrationCheck: (ipHash: string) => assertRegistrationQuota(db, ipHash),
  };
}
