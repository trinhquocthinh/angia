import type { HealthMasterKeyRing } from '@angia/crypto';
import { and, eq } from 'drizzle-orm';
import type { Database } from '@src/shared/db/createDatabase.js';
import { type FamilyScope, withFamilyScope } from '@src/shared/db/withFamilyScope.js';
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
          profile: async (id) => {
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
          },
          sources: async (profileId, query, includeMeasurements) => {
            const s = { tx, familyId, profileId };
            // Cùng một pg client: chạy tuần tự, không xếp nhiều query đang thực thi.
            return [
              await listTimelinePrescriptions(s, query),
              await listTimelineRevisits(s, query),
              await listTimelineLabResults(s, query),
              await listTimelineStoppedCourses(s, query),
              await listTimelineAdherencePeriods(s, query),
              await listTimelineTemperatures(s, query),
              await listTimelineAsNeededDoses(s, query),
              await listTimelinePainEntries(s, query),
              await listTimelinePainIssueStatuses(s, query),
              await listTimelineExercisesStarted(s, query),
              includeMeasurements ? await listTimelineMeasurements(s, query) : [],
            ];
          },
          prescriptionPairs: (profileId, ids) =>
            loadTimelinePrescriptionPairs({ tx, familyId, profileId }, ids),
        }),
      ),
  };
}
