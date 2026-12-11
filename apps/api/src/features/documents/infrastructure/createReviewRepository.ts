import type { HealthMasterKeyRing } from '@angia/crypto';
import type { Database } from '@src/shared/db/createDatabase.js';
import { withFamilyScope } from '@src/shared/db/withFamilyScope.js';
import type { ReviewRepository } from '../application/reviewPorts.js';
import { createReviewStore } from './createReviewStore.js';

export function createReviewRepository(
  db: Database,
  masterKeys: HealthMasterKeyRing,
  now: () => Date = () => new Date(),
): ReviewRepository {
  return {
    withFamily: (familyId, work) =>
      withFamilyScope(db, familyId, (tx) => work(createReviewStore(tx, familyId, masterKeys, now))),
  };
}
