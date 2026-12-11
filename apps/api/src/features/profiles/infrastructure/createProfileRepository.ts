import type { HealthMasterKeyRing } from '@angia/crypto';
import { lockGuardianAccounts } from '@src/features/profiles/guardians/infrastructure/lockGuardianAccounts.js';
import type { PgBoss } from 'pg-boss';
import type { ProfileRepository } from '../application/ports.js';
import type { Database } from '@src/shared/db/createDatabase.js';
import { withFamilyScope } from '@src/shared/db/withFamilyScope.js';
import { createProfileStore } from './createProfileStore.js';

export function createProfileRepository(
  db: Database,
  boss: PgBoss,
  masterKeys: HealthMasterKeyRing,
  now: () => Date = () => new Date(),
): ProfileRepository {
  return {
    withFamily: (familyId, work) =>
      withFamilyScope(db, familyId, async (tx) => {
        await lockGuardianAccounts(tx, familyId);
        return work(createProfileStore(tx, familyId, boss, masterKeys, now));
      }),
  };
}
