import type { HealthMasterKeyRing } from '@angia/crypto';
import { sealNullableText } from '@src/shared/crypto/clinicalCryptoHelpers.js';
import { loadFamilyEnvelopeCrypto } from '@src/shared/crypto/loadFamilyEnvelopeCrypto.js';
import { and, eq } from 'drizzle-orm';
import { findProfileInFamily } from '@src/features/profiles/infrastructure/findProfileInFamily.js';
import type { Database } from '@src/shared/db/createDatabase.js';
import { asNeededDoses, medicationCourses } from '@src/shared/db/schema/index.js';
import { type FamilyScope, withFamilyScope } from '@src/shared/db/withFamilyScope.js';
import type { AsNeededDoseRepository } from '../application/ports.js';
import { findAsNeededCourse } from './findAsNeededCourse.js';
import { insertAsNeededDose } from './insertAsNeededDose.js';
import { listStoredAsNeededDoses } from './listStoredAsNeededDoses.js';

// RLS qua withFamilyScope; điều kiện family_id/hồ sơ bổ sung phòng thủ theo chiều sâu.
export function createAsNeededDoseRepository(
  db: Database,
  masterKeys: HealthMasterKeyRing,
  scope: FamilyScope = withFamilyScope,
  profileReadLock: 'share' | null = 'share',
): AsNeededDoseRepository {
  return {
    withFamily: (familyId, work) =>
      scope(db, familyId, (tx) => {
        const getCrypto = () => loadFamilyEnvelopeCrypto(tx, masterKeys, familyId);
        const ofProfile = <T extends typeof asNeededDoses | typeof medicationCourses>(
          table: T,
          profileId: string,
          id: string,
        ) => and(eq(table.id, id), eq(table.familyId, familyId), eq(table.healthProfileId, profileId));
        return work({
          findProfile: (id) => findProfileInFamily(tx, familyId, id, profileReadLock ?? undefined),
          findCourse: async (profileId, courseId) =>
            findAsNeededCourse(tx, familyId, profileId, courseId, await getCrypto()),
          insertDose: async (input) => insertAsNeededDose(tx, familyId, input, await getCrypto()),
          deleteDose: async (profileId, doseId) =>
            (
              await tx
                .delete(asNeededDoses)
                .where(ofProfile(asNeededDoses, profileId, doseId))
                .returning({ id: asNeededDoses.id })
            ).length > 0,
          listDoses: async (profileId, range) =>
            listStoredAsNeededDoses(tx, familyId, profileId, range, await getCrypto()),
          setUserInterval: async (profileId, courseId, text) => {
            const crypto = await getCrypto();
            await tx
              .update(medicationCourses)
              .set({
                userIntervalText: sealNullableText(
                  crypto,
                  familyId,
                  profileId,
                  'medication_courses',
                  courseId,
                  'user_interval_text',
                  text,
                ),
              })
              .where(ofProfile(medicationCourses, profileId, courseId));
          },
        });
      }),
  };
}
