import type pg from 'pg';
import { HEALTH_TABLE_CRYPTO_SPECS } from './healthTableCryptoSpecs.js';

const ENC1_PG_RE = '^enc1\\.[1-9][0-9]{0,4}\\.[A-Za-z0-9_-]{38,}$';
const HMAC1_PG_RE = '^hmac1\\.[0-9a-f]{64}$';

async function addCheckIfMissing(
  client: pg.Client,
  table: string,
  column: string,
  constraintName: string,
  pattern: string,
): Promise<void> {
  const { rows } = await client.query(
    `SELECT 1 FROM pg_constraint WHERE conrelid = $1::regclass AND conname = $2`,
    [`public."${table}"`, constraintName],
  );
  if (rows.length > 0) return;
  await client.query(
    `ALTER TABLE "${table}" ADD CONSTRAINT "${constraintName}" CHECK ("${column}" IS NULL OR "${column}" ~ '${pattern}')`,
  );
}

// Bật CHECK bắt buộc định dạng ^enc1\. / ^hmac1\. sau khi ops:verify-encryption xác nhận 100% dữ liệu sạch.
export async function applyCiphertextChecks(client: pg.Client): Promise<void> {
  await client.query('BEGIN');
  try {
    for (const spec of HEALTH_TABLE_CRYPTO_SPECS) {
      for (const col of [...spec.textCols, ...spec.numCols, ...spec.jsonCols]) {
        await addCheckIfMissing(client, spec.table, col, `${spec.table}_${col}_enc1_check`, ENC1_PG_RE);
      }
      if (spec.blindIndex) {
        const col = spec.blindIndex.targetCol;
        await addCheckIfMissing(client, spec.table, col, `${spec.table}_${col}_hmac1_check`, HMAC1_PG_RE);
      }
    }
    await addCheckIfMissing(
      client,
      'source_documents',
      'image_sha256',
      'source_documents_image_sha256_hmac1_check',
      HMAC1_PG_RE,
    );
    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    throw error;
  }
}
