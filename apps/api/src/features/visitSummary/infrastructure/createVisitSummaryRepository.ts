import { and, eq } from 'drizzle-orm';
import { listAdherencePeriodsBetween } from '@src/features/adherence/infrastructure/listAdherencePeriodsBetween.js';
import { listLatestLabResults } from './listLatestLabResults.js';
import { listSummaryPainIssues } from './listSummaryPainIssues.js';
import { listMeasurementsBetween } from '@src/features/measurements/infrastructure/listMeasurementsBetween.js';
import { findMedicationHistory } from '@src/features/medications/infrastructure/findMedicationHistory.js';
import type { Database } from '@src/shared/db/createDatabase.js';
import { healthProfiles } from '@src/shared/db/schema/index.js';
import { withFamilyScope } from '@src/shared/db/withFamilyScope.js';
import type { VisitSummaryRepository } from '../application/ports.js';

// Tái dùng truy vấn của các phân hệ nguồn trong một transaction withFamilyScope (RLS);
// điều kiện family_id bổ sung phòng thủ theo chiều sâu.
export function createVisitSummaryRepository(db: Database): VisitSummaryRepository {
  return {
    withFamily: (familyId, work) =>
      withFamilyScope(db, familyId, (tx) =>
        work({
          findProfile: async (profileId) => {
            const [profile] = await tx
              .select({
                id: healthProfiles.id,
                displayName: healthProfiles.displayName,
                birthYear: healthProfiles.birthYear,
                vitalsEnabled: healthProfiles.vitalsEnabled,
                consentStatus: healthProfiles.consentStatus,
              })
              .from(healthProfiles)
              .where(and(eq(healthProfiles.id, profileId), eq(healthProfiles.familyId, familyId)));
            return profile
              ? { ...profile, birthYear: profile.birthYear === null ? null : Number(profile.birthYear) }
              : null;
          },
          findMedicationHistory: (profileId) => findMedicationHistory(tx, familyId, profileId),
          listMeasurementsBetween: (profileId, from, to) =>
            listMeasurementsBetween(tx, familyId, profileId, undefined, from, to),
          listLabResults: (profileId, to) => listLatestLabResults(tx, familyId, profileId, to),
          listAdherencePeriodsBetween: (profileId, from, to) =>
            listAdherencePeriodsBetween(tx, familyId, profileId, from, to),
          listPainIssues: (profileId, from, to) => listSummaryPainIssues(tx, familyId, profileId, from, to),
        }),
      ),
  };
}
