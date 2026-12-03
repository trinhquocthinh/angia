import type { HealthMasterKeyRing } from '@angia/crypto';
import { loadFamilyEnvelopeCrypto } from '@src/shared/crypto/loadFamilyEnvelopeCrypto.js';
import { painIssues } from '@src/shared/db/schema/index.js';
import type { Database } from '@src/shared/db/createDatabase.js';
import { type FamilyScope, type FamilyScopedTx, withFamilyScope } from '@src/shared/db/withFamilyScope.js';
import { findProfileInFamily } from '@src/features/profiles/infrastructure/findProfileInFamily.js';
import type { PainIssueRepository, PainIssueStore } from '../application/ports.js';
import { painIssueWhere } from './painIssueWhere.js';
import { findStoredPainIssue } from './findStoredPainIssue.js';
import { findTrackingPainIssue } from './findTrackingPainIssue.js';
import { readPainSummaries } from './readPainSummaries.js';
import { readPainDetail } from './readPainDetail.js';
import { insertStoredPainIssue } from './insertStoredPainIssue.js';
import { updateStoredPainIssue } from './updateStoredPainIssue.js';
import { changeStoredPainStatus } from './changeStoredPainStatus.js';
import { countPainImpact } from './countPainImpact.js';
import { firstPainRecordedAt } from './firstPainRecordedAt.js';
import { painEntryStore } from './painEntryStore.js';
import { exerciseNoteStore } from './exerciseNoteStore.js';
import { drizzlePainContextReader } from './drizzlePainContextReader.js';

function buildPainStore(
  tx: FamilyScopedTx,
  familyId: string,
  masterKeys: HealthMasterKeyRing,
): PainIssueStore {
  const getCrypto = () => loadFamilyEnvelopeCrypto(tx, masterKeys, familyId);
  return {
    findProfile: (id) => findProfileInFamily(tx, familyId, id),
    findIssue: async (profileId, issueId, lock) =>
      findStoredPainIssue(tx, familyId, profileId, issueId, lock, await getCrypto()),
    findTrackingIssue: async (profileId, location, exclude) =>
      findTrackingPainIssue(tx, familyId, profileId, location, await getCrypto(), exclude),
    listIssues: async (profileId, status) =>
      readPainSummaries(tx, familyId, profileId, await getCrypto(), status),
    getDetail: async (profileId, issueId) =>
      readPainDetail(tx, familyId, profileId, issueId, await getCrypto()),
    insertIssue: async (input) => insertStoredPainIssue(tx, familyId, input, await getCrypto()),
    updateIssue: async (profileId, issueId, value, audit) =>
      updateStoredPainIssue(tx, familyId, profileId, issueId, value, audit, await getCrypto()),
    changeStatus: async (profileId, issueId, value) =>
      changeStoredPainStatus(tx, familyId, profileId, issueId, value, await getCrypto()),
    countImpact: (profileId, issueId) => countPainImpact(tx, familyId, profileId, issueId),
    firstRecordedAt: (profileId, issueId) => firstPainRecordedAt(tx, familyId, profileId, issueId),
    readContext: async (profileId, from, to) =>
      drizzlePainContextReader(tx, familyId, profileId, from, to, await getCrypto()),
    deleteIssue: async (profileId, issueId) => {
      await tx.delete(painIssues).where(painIssueWhere(familyId, profileId, issueId));
    },
    ...painEntryStore(tx, familyId, getCrypto),
    ...exerciseNoteStore(tx, familyId, getCrypto),
  };
}

export function drizzlePainIssueRepository(
  db: Database,
  masterKeys: HealthMasterKeyRing,
  scope: FamilyScope = withFamilyScope,
): PainIssueRepository {
  return {
    withFamily: (familyId, work) =>
      scope(db, familyId, (tx) => work(buildPainStore(tx, familyId, masterKeys))),
  };
}
