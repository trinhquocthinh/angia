import type { FamilyEnvelopeCrypto } from '@angia/crypto';
import type { FamilyScopedTx } from '@src/shared/db/withFamilyScope.js';
import { readPainSummaries } from './readPainSummaries.js';
import { readPainEntries } from './readPainEntries.js';
import { readExerciseNotes } from './readExerciseNotes.js';
import { readPainStatusEvents } from './readPainStatusEvents.js';

export async function readPainDetail(
  tx: FamilyScopedTx,
  familyId: string,
  profileId: string,
  issueId: string,
  crypto: FamilyEnvelopeCrypto,
) {
  const summary = (await readPainSummaries(tx, familyId, profileId, crypto, 'all', issueId))[0];
  if (!summary) return null;
  return {
    ...summary,
    entries: await readPainEntries(tx, familyId, profileId, issueId, crypto),
    exercises: await readExerciseNotes(tx, familyId, profileId, issueId, crypto),
    statusEvents: await readPainStatusEvents(tx, familyId, profileId, issueId),
  };
}
