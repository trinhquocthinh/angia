import type { HealthMasterKeyRing } from '@angia/crypto';
import { and, eq } from 'drizzle-orm';
import { listAdherencePeriodsBetween } from '@src/features/adherence/infrastructure/listAdherencePeriodsBetween.js';
import { listLatestLabResults } from './listLatestLabResults.js';
import { listSummaryPainIssues } from './listSummaryPainIssues.js';
import { listMeasurementsBetween } from '@src/features/measurements/infrastructure/listMeasurementsBetween.js';
import { findMedicationHistory } from '@src/features/medications/infrastructure/findMedicationHistory.js';
import type { Database } from '@src/shared/db/createDatabase.js';
import { healthProfiles } from '@src/shared/db/schema/index.js';
import { withFamilyScope } from '@src/shared/db/withFamilyScope.js';
import { openProfileBirthYear, openProfileText } from '@src/shared/crypto/healthProfileCrypto.js';
import { loadFamilyEnvelopeCrypto } from '@src/shared/crypto/loadFamilyEnvelopeCrypto.js';
import type { VisitSummaryRepository } from '../application/ports.js';

// Tái dùng truy vấn của các phân hệ nguồn trong một transaction withFamilyScope (RLS);
// điều kiện family_id bổ sung phòng thủ theo chiều sâu.
export function createVisitSummaryRepository(
  db: Database,
  masterKeys: HealthMasterKeyRing,
): VisitSummaryRepository {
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
            if (!profile) return null;
            const crypto = await loadFamilyEnvelopeCrypto(tx, masterKeys, familyId);
            return {
              ...profile,
              displayName: openProfileText(crypto, familyId, profile.id, 'display_name', profile.displayName),
              birthYear: openProfileBirthYear(crypto, familyId, profile.id, profile.birthYear),
            };
          },
          findMedicationHistory: async (profileId) =>
            findMedicationHistory(
              tx,
              familyId,
              profileId,
              await loadFamilyEnvelopeCrypto(tx, masterKeys, familyId),
            ),
          listMeasurementsBetween: (profileId, from, to) =>
            listMeasurementsBetween(tx, familyId, profileId, undefined, from, to),
          listLabResults: (profileId, to) => listLatestLabResults(tx, familyId, profileId, to),
          listAdherencePeriodsBetween: async (profileId, from, to) =>
            listAdherencePeriodsBetween(
              tx,
              familyId,
              profileId,
              from,
              to,
              await loadFamilyEnvelopeCrypto(tx, masterKeys, familyId),
            ),
          listPainIssues: (profileId, from, to) => listSummaryPainIssues(tx, familyId, profileId, from, to),
        }),
      ),
  };
}
