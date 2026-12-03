import {
  EncryptionKeyUnavailableError,
  buildFamilyEnvelopeFromRows,
  type FamilyEnvelopeCrypto,
  type FamilyObjectKeyProvider,
  type HealthMasterKeyRing,
  type StoredFamilyDataKeyRow,
} from '@angia/crypto';
import type pg from 'pg';
import { withFamilyScope } from '../db/withFamilyScope.js';

// Không cache trên pg.PoolClient vì kết nối được tái sử dụng giữa nhiều job và giữa vai trò _app / _data_export.
export async function loadWorkerFamilyCrypto(
  client: pg.PoolClient,
  ring: HealthMasterKeyRing,
  familyId: string,
): Promise<FamilyEnvelopeCrypto> {
  const { rows } = await client.query<StoredFamilyDataKeyRow>(
    `SELECT family_id AS "familyId", dek_version AS "dekVersion", state,
            wrapping_mode AS "wrappingMode", kek_id AS "kekId", wrapped_dek AS "wrappedDek"
       FROM family_data_keys
      WHERE family_id = $1 AND state IN ('active', 'decrypt_only')
      ORDER BY dek_version ASC`,
    [familyId],
  );
  return buildFamilyEnvelopeFromRows(ring, familyId, rows);
}

export function createWorkerFamilyObjectKeyProvider(
  pool: pg.Pool,
  ring: HealthMasterKeyRing,
): FamilyObjectKeyProvider {
  return {
    getActiveObjectKey: (familyId) =>
      withFamilyScope(pool, familyId, async (client) => {
        const envelope = await loadWorkerFamilyCrypto(client, ring, familyId);
        return { dekVersion: envelope.activeVersion, key: envelope.activeSubkeys.objKey };
      }),
    getObjectKeyByVersion: (familyId, dekVersion) =>
      withFamilyScope(pool, familyId, async (client) => {
        const envelope = await loadWorkerFamilyCrypto(client, ring, familyId);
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
