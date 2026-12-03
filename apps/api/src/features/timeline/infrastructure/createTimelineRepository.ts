import type { HealthMasterKeyRing } from '@angia/crypto';
import { and, eq } from 'drizzle-orm';
import type { Database } from '@src/shared/db/createDatabase.js';
import { type FamilyScope, type FamilyScopedTx, withFamilyScope } from '@src/shared/db/withFamilyScope.js';
import { healthProfiles } from '@src/shared/db/schema/index.js';
import { openProfileBirthYear } from '@src/shared/crypto/healthProfileCrypto.js';
import { loadFamilyEnvelopeCrypto } from '@src/shared/crypto/loadFamilyEnvelopeCrypto.js';
import type { TimelineRepository } from '../application/ports.js';
import { listTimelinePrescriptions } from './listTimelinePrescriptions.js';
import { listTimelineRevisits } from './listTimelineRevisits.js';
import { listTimelineMeasurements } from './listTimelineMeasurements.js';
import { listTimelineLabResults } from './listTimelineLabResults.js';
import { listTimelineStoppedCourses } from './listTimelineStoppedCourses.js';
import { listTimelineAdherencePeriods } from './listTimelineAdherencePeriods.js';
import { loadTimelinePrescriptionPairs } from './loadTimelinePrescriptionPairs.js';
import { listTimelineTemperatures } from './listTimelineTemperatures.js';
import { listTimelineAsNeededDoses } from './listTimelineAsNeededDoses.js';
import { listTimelinePainEntries } from './listTimelinePainEntries.js';
import { listTimelinePainIssueStatuses } from './listTimelinePainIssueStatuses.js';
import { listTimelineExercisesStarted } from './listTimelineExercisesStarted.js';

async function findTimelineProfile(
  tx: FamilyScopedTx,
  masterKeys: HealthMasterKeyRing,
  familyId: string,
  id: string,
) {
  const row = (
    await tx
      .select({
        consentStatus: healthProfiles.consentStatus,
        birthYear: healthProfiles.birthYear,
        vitalsEnabled: healthProfiles.vitalsEnabled,
      })
      .from(healthProfiles)
      .where(and(eq(healthProfiles.familyId, familyId), eq(healthProfiles.id, id)))
  )[0];
  if (!row) return null;
  const birthYear =
    row.birthYear === null
      ? null
      : openProfileBirthYear(
          await loadFamilyEnvelopeCrypto(tx, masterKeys, familyId),
          familyId,
          id,
          row.birthYear,
        );
  return { ...row, birthYear };
}

export function createTimelineRepository(
  db: Database,
  masterKeys: HealthMasterKeyRing,
  scope: FamilyScope = withFamilyScope,
): TimelineRepository {
  // Cùng ảnh chụp dữ liệu cho mười một nguồn, đồng thuận và so sánh đơn.
  const reader: Pick<Database, 'transaction'> = {
    transaction: (work) =>
      db.transaction(work, { isolationLevel: 'repeatable read', accessMode: 'read only' }),
  };
  return {
    withFamily: (familyId, work) =>
      scope(reader, familyId, (tx) =>
        work({
          profile: (id) => findTimelineProfile(tx, masterKeys, familyId, id),
          sources: async (profileId, query, includeMeasurements) => {
            const s = { tx, familyId, profileId };
            const crypto = await loadFamilyEnvelopeCrypto(tx, masterKeys, familyId);
            // Cùng một pg client: chạy tuần tự, không xếp nhiều query đang thực thi.
            return [
              await listTimelinePrescriptions(s, query, crypto),
              await listTimelineRevisits(s, query),
              await listTimelineLabResults(s, query, crypto),
              await listTimelineStoppedCourses(s, query, crypto),
              await listTimelineAdherencePeriods(s, query, crypto),
              await listTimelineTemperatures(s, query, crypto),
              await listTimelineAsNeededDoses(s, query, crypto),
              await listTimelinePainEntries(s, query, crypto),
              await listTimelinePainIssueStatuses(s, query, crypto),
              await listTimelineExercisesStarted(s, query, crypto),
              includeMeasurements ? await listTimelineMeasurements(s, query, crypto) : [],
            ];
          },
          prescriptionPairs: async (profileId, ids) =>
            loadTimelinePrescriptionPairs(
              { tx, familyId, profileId },
              await loadFamilyEnvelopeCrypto(tx, masterKeys, familyId),
              ids,
            ),
        }),
      ),
  };
}
