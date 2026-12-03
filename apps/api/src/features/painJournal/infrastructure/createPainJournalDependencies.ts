import type { HealthMasterKeyRing } from '@angia/crypto';
import type { Database } from '@src/shared/db/createDatabase.js';
import { withSelfScope } from '@src/shared/db/withSelfScope.js';
import { drizzlePainIssueRepository } from './drizzlePainIssueRepository.js';

export function createPainJournalDependencies(db: Database, masterKeys: HealthMasterKeyRing) {
  return {
    repository: drizzlePainIssueRepository(db, masterKeys),
    forProfile: (profileId: string) =>
      drizzlePainIssueRepository(db, masterKeys, (scopedDb, familyId, work) =>
        withSelfScope(scopedDb, { familyId, profileId }, work),
      ),
  };
}
