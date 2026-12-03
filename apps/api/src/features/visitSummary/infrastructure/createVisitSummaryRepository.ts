import type { HealthMasterKeyRing } from '@angia/crypto';
import { and, eq } from 'drizzle-orm';
import { listAdherencePeriodsBetween } from '@src/features/adherence/infrastructure/listAdherencePeriodsBetween.js';
import { listLatestLabResults } from './listLatestLabResults.js';
import { listSummaryPainIssues } from './listSummaryPainIssues.js';
import { listMeasurementsBetween } from '@src/features/measurements/infrastructure/listMeasurementsBetween.js';
import { findMedicationHistory } from '@src/features/medications/infrastructure/findMedicationHistory.js';
import type { Database } from '@src/shared/db/createDatabase.js';
import { healthProfiles } from '@src/shared/db/schema/index.js';
import { type FamilyScopedTx, withFamilyScope } from '@src/shared/db/withFamilyScope.js';
import { openProfileBirthYear, openProfileText } from '@src/shared/crypto/healthProfileCrypto.js';
import { loadFamilyEnvelopeCrypto } from '@src/shared/crypto/loadFamilyEnvelopeCrypto.js';
import type { VisitSummaryRepository } from '../application/ports.js';

type VisitSummaryStore = Parameters<Parameters<VisitSummaryRepository['withFamily']>[1]>[0];

async function findSummaryProfile(
  tx: FamilyScopedTx,
  masterKeys: HealthMasterKeyRing,
  familyId: string,
  profileId: string,
) {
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
}

function buildVisitSummaryStore(
  tx: FamilyScopedTx,
  familyId: string,
  masterKeys: HealthMasterKeyRing,
): VisitSummaryStore {
  const getCrypto = () => loadFamilyEnvelopeCrypto(tx, masterKeys, familyId);
  return {
    findProfile: (profileId) => findSummaryProfile(tx, masterKeys, familyId, profileId),
    findMedicationHistory: async (profileId) =>
      findMedicationHistory(tx, familyId, profileId, await getCrypto()),
    listMeasurementsBetween: async (profileId, from, to) =>
      listMeasurementsBetween(tx, familyId, profileId, undefined, from, to, await getCrypto()),
    listLabResults: async (profileId, to) =>
      listLatestLabResults(tx, familyId, profileId, to, await getCrypto()),
    listAdherencePeriodsBetween: async (profileId, from, to) =>
      listAdherencePeriodsBetween(tx, familyId, profileId, from, to, await getCrypto()),
    listPainIssues: async (profileId, from, to) =>
      listSummaryPainIssues(tx, familyId, profileId, from, to, await getCrypto()),
  };
}

// Tái dùng truy vấn của các phân hệ nguồn trong một transaction withFamilyScope (RLS);
// điều kiện family_id bổ sung phòng thủ theo chiều sâu.
export function createVisitSummaryRepository(
  db: Database,
  masterKeys: HealthMasterKeyRing,
): VisitSummaryRepository {
  return {
    withFamily: (familyId, work) =>
      withFamilyScope(db, familyId, (tx) => work(buildVisitSummaryStore(tx, familyId, masterKeys))),
  };
}
