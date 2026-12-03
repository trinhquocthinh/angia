import {
  buildFamilyEnvelopeFromRows,
  generateFamilyDek,
  loadHealthMasterKeys,
  wrapFamilyDek,
  type FamilyEnvelopeCrypto,
  type HealthMasterKeyRing,
  type StoredFamilyDataKeyRow,
} from '@angia/crypto';
import type pg from 'pg';

export const TEST_APP_MASTER_KEYS = loadHealthMasterKeys({
  masterKeysEnv: `k1:${Buffer.alloc(32, 0x55).toString('base64')}`,
});

export async function seedFamilyDataKey(
  owner: pg.ClientBase | pg.Pool,
  familyId: string,
  masterKeys: HealthMasterKeyRing = TEST_APP_MASTER_KEYS,
): Promise<FamilyEnvelopeCrypto> {
  const dek = generateFamilyDek();
  try {
    const wrapped = wrapFamilyDek(masterKeys, { familyId, dekVersion: 1, dek });
    await owner.query(
      `INSERT INTO family_data_keys(family_id, dek_version, state, wrapping_mode, kek_id, wrapped_dek)
       VALUES ($1, 1, 'active', 'server_kek_v1', $2, $3) ON CONFLICT DO NOTHING`,
      [familyId, wrapped.kekId, wrapped.wrappedDek],
    );
  } finally {
    dek.fill(0);
  }
  return loadTestFamilyCrypto(owner, familyId, masterKeys);
}

export async function loadTestFamilyCrypto(
  owner: pg.ClientBase | pg.Pool,
  familyId: string,
  masterKeys: HealthMasterKeyRing = TEST_APP_MASTER_KEYS,
): Promise<FamilyEnvelopeCrypto> {
  const { rows } = await owner.query<StoredFamilyDataKeyRow>(
    `SELECT family_id AS "familyId", dek_version AS "dekVersion", state,
            wrapping_mode AS "wrappingMode", kek_id AS "kekId", wrapped_dek AS "wrappedDek"
       FROM family_data_keys
      WHERE family_id = $1 AND state IN ('active', 'decrypt_only')
      ORDER BY dek_version ASC`,
    [familyId],
  );
  return buildFamilyEnvelopeFromRows(masterKeys, familyId, rows);
}
