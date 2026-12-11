import type { HealthMasterKeyRing } from '@angia/crypto';
import { loadFamilyEnvelopeCrypto } from '@src/shared/crypto/loadFamilyEnvelopeCrypto.js';
import { findProfileInFamily } from '@src/features/profiles/infrastructure/findProfileInFamily.js';
import type { Database } from '@src/shared/db/createDatabase.js';
import { type FamilyScope, withFamilyScope } from '@src/shared/db/withFamilyScope.js';
import { findProfilePrescription } from '@src/features/prescriptions/infrastructure/findProfilePrescription.js';
import { reconcileProfileTodayReminders } from '@src/features/reminders/infrastructure/reconcileProfileTodayReminders.js';
import type { MedicationManagementRepository } from '../application/managementPorts.js';
import { findMedicationCourse } from './findMedicationCourse.js';
import { stopStoredMedicationCourse } from './stopStoredMedicationCourse.js';
import { findMedicationCourses } from './findMedicationCourses.js';
import { findMedicationHistory } from './findMedicationHistory.js';
import { insertMedicationCourses } from './insertMedicationCourses.js';
import { lockMedicationProfile } from './lockMedicationProfile.js';
import { replaceMedicationCourses } from './replaceMedicationCourses.js';

export function createMedicationRepository(
  db: Database,
  masterKeys: HealthMasterKeyRing,
  scope: FamilyScope = withFamilyScope,
  profileReadLock: 'share' | null = 'share',
  now: () => Date = () => new Date(),
): MedicationManagementRepository {
  return {
    withFamily: (familyId, work) =>
      scope(db, familyId, (tx) => {
        const getCrypto = () => loadFamilyEnvelopeCrypto(tx, masterKeys, familyId);
        return work({
          findProfile: (id) => findProfileInFamily(tx, familyId, id, profileReadLock ?? undefined),
          lockMedicationProfile: (id) => lockMedicationProfile(tx, familyId, id),
          findMedicationCourse: async (id, courseId) =>
            findMedicationCourse(tx, familyId, id, courseId, await getCrypto()),
          findPrescription: async (id, prescriptionId) =>
            findProfilePrescription(tx, familyId, id, prescriptionId, await getCrypto()),
          stopMedicationCourse: async (id, courseId, endDate) =>
            stopStoredMedicationCourse(tx, familyId, id, courseId, endDate, await getCrypto()),
          findMedicationCourses: async (id) => findMedicationCourses(tx, familyId, id, await getCrypto()),
          findMedicationHistory: async (id) => findMedicationHistory(tx, familyId, id, await getCrypto()),
          replaceMedicationCourses: (id, ids, endDate) =>
            replaceMedicationCourses(tx, familyId, id, ids, endDate),
          insertMedicationCourses: async (inputs) =>
            insertMedicationCourses(tx, familyId, inputs, await getCrypto()),
          reconcileTodayReminders: async (profileId, at) => {
            if (scope !== withFamilyScope) return;
            await reconcileProfileTodayReminders(tx, familyId, profileId, masterKeys, at ?? now());
          },
        });
      }),
  };
}
