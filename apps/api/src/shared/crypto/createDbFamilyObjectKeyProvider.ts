import {
  EncryptionKeyUnavailableError,
  type FamilyObjectKeyProvider,
  type HealthMasterKeyRing,
} from '@angia/crypto';
import type { Database } from '@src/shared/db/createDatabase.js';
import { withFamilyScope } from '@src/shared/db/withFamilyScope.js';
import { loadFamilyEnvelopeCrypto } from './loadFamilyEnvelopeCrypto.js';

export function createDbFamilyObjectKeyProvider(
  db: Database,
  ring: HealthMasterKeyRing,
): FamilyObjectKeyProvider {
  return {
    getActiveObjectKey: (familyId) =>
      withFamilyScope(db, familyId, async (tx) => {
        const envelope = await loadFamilyEnvelopeCrypto(tx, ring, familyId);
        return { dekVersion: envelope.activeVersion, key: envelope.activeSubkeys.objKey };
      }),
    getObjectKeyByVersion: (familyId, dekVersion) =>
      withFamilyScope(db, familyId, async (tx) => {
        const envelope = await loadFamilyEnvelopeCrypto(tx, ring, familyId);
        const subkeys = envelope.getSubkeys(dekVersion);
        if (!subkeys) {
          throw new EncryptionKeyUnavailableError(
            `Không tìm thấy khóa object S3 dek_version=${dekVersion} cho gia đình ${familyId}.`,
          );
        }
        return subkeys.objKey;
      }),
  };
}
