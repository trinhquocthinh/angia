import type { HealthMasterKeyRing } from '@angia/crypto';
import { loadFamilyEnvelopeCrypto } from '@src/shared/crypto/loadFamilyEnvelopeCrypto.js';
import { findProfileInFamily } from '@src/features/profiles/infrastructure/findProfileInFamily.js';
import type { Database } from '@src/shared/db/createDatabase.js';
import { withFamilyScope } from '@src/shared/db/withFamilyScope.js';
import type { AdherenceRepository } from '../application/ports.js';
import { closeAdherencePeriod } from './closeAdherencePeriod.js';
import { findLatestAdherencePeriod } from './findLatestAdherencePeriod.js';
import { insertAdherencePeriod } from './insertAdherencePeriod.js';
import { listStoredAdherencePeriods } from './listStoredAdherencePeriods.js';
import { lockAdherenceProfile } from './lockAdherenceProfile.js';

// RLS qua withFamilyScope; điều kiện family_id bổ sung phòng thủ theo chiều sâu.
export function createAdherenceRepository(
  db: Database,
  masterKeys: HealthMasterKeyRing,
): AdherenceRepository {
  return {
    withFamily: (familyId, work) =>
      withFamilyScope(db, familyId, (tx) => {
        const getCrypto = () => loadFamilyEnvelopeCrypto(tx, masterKeys, familyId);
        return work({
          findProfile: (id) => findProfileInFamily(tx, familyId, id, 'share'),
          lockAdherenceProfile: (id) => lockAdherenceProfile(tx, familyId, id),
          findLatestPeriod: async (id, name) =>
            findLatestAdherencePeriod(tx, familyId, id, name, await getCrypto()),
          closePeriod: (id, periodId, toDate) => closeAdherencePeriod(tx, familyId, id, periodId, toDate),
          insertPeriod: async (input) => insertAdherencePeriod(tx, familyId, input, await getCrypto()),
          listPeriods: async (id) => listStoredAdherencePeriods(tx, familyId, id, await getCrypto()),
        });
      }),
  };
}
