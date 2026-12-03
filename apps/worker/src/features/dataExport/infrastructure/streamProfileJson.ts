import type { HealthMasterKeyRing } from '@angia/crypto';
import type pg from 'pg';
import { loadWorkerFamilyCrypto } from '@src/shared/crypto/loadWorkerFamilyCrypto.js';
import { withFamilyScope } from '@src/shared/db/withFamilyScope.js';
import { decryptExportProfileRow, decryptExportTableRow } from './decryptExportRow.js';
import { EXPORT_TABLE_QUERIES } from './exportTableQueries.js';
import { streamExportRows } from './streamExportRows.js';
import { exportJson } from './exportJson.js';

export async function* streamProfileJson(
  client: pg.PoolClient,
  familyId: string,
  profileId: string,
  masterKeys: HealthMasterKeyRing,
): AsyncIterable<Uint8Array> {
  const { row, crypto } = await withFamilyScope(client, familyId, async (db) => {
    const { rows } = await db.query('SELECT * FROM health_profiles WHERE id = $1 AND family_id = $2', [
      profileId,
      familyId,
    ]);
    if (!rows[0]) throw new Error('export_profile_missing');
    return {
      row: rows[0] as Record<string, unknown>,
      crypto: await loadWorkerFamilyCrypto(db, masterKeys, familyId),
    };
  });
  yield Buffer.from(`{"health_profiles":${exportJson(decryptExportProfileRow(crypto, row))}`);
  for (const table of EXPORT_TABLE_QUERIES) {
    yield Buffer.from(`,${JSON.stringify(table.name)}:[`);
    let separator = '';
    for await (const raw of streamExportRows(client, familyId, profileId, table.sql)) {
      const decrypted = decryptExportTableRow(crypto, familyId, profileId, table.name, raw);
      yield Buffer.from(separator + exportJson(decrypted));
      separator = ',';
    }
    yield Buffer.from(']');
  }
  yield Buffer.from('}');
}
