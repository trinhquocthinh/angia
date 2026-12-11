import type { HealthMasterKeyRing } from '@angia/crypto';
import { findProfileInFamily } from '@src/features/profiles/infrastructure/findProfileInFamily.js';
import { and, desc, eq, inArray } from 'drizzle-orm';
import { lockMedicationProfile } from '@src/features/medications/infrastructure/lockMedicationProfile.js';
import { findMedicationCourses } from '@src/features/medications/infrastructure/findMedicationCourses.js';
import { replaceMedicationCourses } from '@src/features/medications/infrastructure/replaceMedicationCourses.js';
import { insertMedicationCourses } from '@src/features/medications/infrastructure/insertMedicationCourses.js';
import { insertLabResults } from '@src/features/labResults/infrastructure/insertLabResults.js';
import { findLabResultsOn } from '@src/features/labResults/infrastructure/findLabResultsOn.js';
import { findMeasurementsOn } from '@src/features/measurements/infrastructure/findMeasurementsOn.js';
import {
  toMeasurement,
  toMeasurementRow,
} from '@src/features/measurements/infrastructure/measurementRows.js';
import { findPrescriptionsOn } from '@src/features/prescriptions/infrastructure/findPrescriptionsOn.js';
import { insertPrescription } from '@src/features/prescriptions/infrastructure/insertPrescription.js';
import { extractions, measurements, sourceDocuments } from '@src/shared/db/schema/index.js';
import type { FamilyScopedTx } from '@src/shared/db/withFamilyScope.js';
import { loadFamilyEnvelopeCrypto } from '@src/shared/crypto/loadFamilyEnvelopeCrypto.js';
import { reconcileProfileTodayReminders } from '@src/features/reminders/infrastructure/reconcileProfileTodayReminders.js';
import type { ReviewStore } from '../application/reviewPorts.js';
import { findDocumentWithConsent } from './findDocumentWithConsent.js';
import { listDocumentPage } from './listDocumentPage.js';
import { lockDuplicateRecord } from './lockDuplicateRecord.js';

async function findLatestDocumentExtraction(
  tx: FamilyScopedTx,
  familyId: string,
  documentId: string,
  getCrypto: () => ReturnType<typeof loadFamilyEnvelopeCrypto>,
) {
  const row = (
    await tx
      .select({
        id: extractions.id,
        sourceDocumentId: extractions.sourceDocumentId,
        payload: extractions.payload,
      })
      .from(extractions)
      .where(and(eq(extractions.sourceDocumentId, documentId), eq(extractions.familyId, familyId)))
      .orderBy(desc(extractions.createdAt), desc(extractions.id))
      .limit(1)
  )[0];
  if (!row) return null;
  const crypto = await getCrypto();
  return crypto.openJson(
    { familyId, ownerId: row.sourceDocumentId, table: 'extractions', rowId: row.id, column: 'payload' },
    row.payload,
  );
}

// Chạy trong transaction đã SET LOCAL app.family_id; bộ lọc family_id bổ sung phòng thủ theo chiều sâu.
export function createReviewStore(
  tx: FamilyScopedTx,
  familyId: string,
  masterKeys: HealthMasterKeyRing,
  now: () => Date = () => new Date(),
): ReviewStore {
  const owned = (id: string) => and(eq(sourceDocuments.id, id), eq(sourceDocuments.familyId, familyId));
  const getCrypto = () => loadFamilyEnvelopeCrypto(tx, masterKeys, familyId);
  return {
    listDocuments: (filter) => listDocumentPage(tx, familyId, filter),
    findDocument: (id, options) => findDocumentWithConsent(tx, familyId, id, options?.lock ?? false),
    findLatestExtraction: (documentId) => findLatestDocumentExtraction(tx, familyId, documentId, getCrypto),
    insertMeasurement: async (input) => {
      const crypto = await getCrypto();
      const [row] = await tx
        .insert(measurements)
        .values(toMeasurementRow(input, familyId, crypto))
        .returning();
      if (!row) throw new Error('Không tạo được số đo');
      return toMeasurement(crypto, familyId, row);
    },
    insertPrescription: async (input) => insertPrescription(tx, familyId, input, await getCrypto()),
    insertMedicationCourses: async (inputs) =>
      insertMedicationCourses(tx, familyId, inputs, await getCrypto()),
    reconcileTodayReminders: (profileId) =>
      reconcileProfileTodayReminders(tx, familyId, profileId, masterKeys, now()),
    lockMedicationProfile: (profileId) => lockMedicationProfile(tx, familyId, profileId),
    lockDuplicateRecord: (profileId, type, date) => lockDuplicateRecord(tx, familyId, profileId, type, date),
    findMedicationCourses: async (profileId) =>
      findMedicationCourses(tx, familyId, profileId, await getCrypto()),
    replaceMedicationCourses: (profileId, ids, endDate) =>
      replaceMedicationCourses(tx, familyId, profileId, ids, endDate),
    insertLabResults: async (inputs) => insertLabResults(tx, familyId, inputs, await getCrypto()),
    findPrescriptionsOn: async (profileId, date) =>
      findPrescriptionsOn(tx, familyId, profileId, date, await getCrypto()),
    findLabResultsOn: async (profileId, date) =>
      findLabResultsOn(tx, familyId, profileId, date, await getCrypto()),
    findMeasurementsOn: async (profileId, kind, date) =>
      findMeasurementsOn(tx, familyId, profileId, kind, date, await getCrypto()),
    findProfile: (id) => findProfileInFamily(tx, familyId, id, 'share'),
    markApproved: async (id, changes, from) => {
      const [row] = await tx
        .update(sourceDocuments)
        .set({ status: 'approved', ...changes })
        .where(and(owned(id), inArray(sourceDocuments.status, [...from])))
        .returning();
      if (!row) throw new Error('Chứng từ không còn ở trạng thái được duyệt');
      return row;
    },
  };
}
