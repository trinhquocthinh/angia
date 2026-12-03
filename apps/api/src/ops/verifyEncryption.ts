import {
  buildFamilyEnvelopeFromRows,
  type FamilyEnvelopeCrypto,
  type HealthMasterKeyRing,
  type StoredFamilyDataKeyRow,
  unwrapExportDek,
} from '@angia/crypto';
import type { S3Client } from '@aws-sdk/client-s3';
import type pg from 'pg';
import { applyCiphertextChecks } from './applyCiphertextChecks.js';
import { countInvalidQueueEmailJobs } from './auditQueueEmailJobs.js';
import {
  ENC1_TOKEN_RE,
  HEALTH_TABLE_CRYPTO_SPECS,
  HMAC1_TOKEN_RE,
  type HealthTableCryptoSpec,
} from './healthTableCryptoSpecs.js';
import type { ReadyExportVerifyMeta } from './verifyAngiae01S3Object.js';
import { verifyS3BucketEncryption, type S3BucketAuditResult } from './verifyS3BucketEncryption.js';

export interface VerifyEncryptionResult {
  readonly ok: boolean;
  readonly unprovisionedFamilies: number;
  readonly invalidKeyRows: number;
  readonly invalidExports: number;
  readonly invalidQueueEmailJobs: number;
  readonly plaintextOrTamperedRows: Readonly<Record<string, number>>;
  readonly s3: S3BucketAuditResult;
  readonly checksEnforced: boolean;
}

async function loadAndVerifyKeys(client: pg.Client, masterKeys: HealthMasterKeyRing) {
  const { rows: families } = await client.query<{ id: string }>('SELECT id FROM public.families ORDER BY id');
  const { rows: keyRows } = await client.query<StoredFamilyDataKeyRow>(
    `SELECT family_id AS "familyId", dek_version AS "dekVersion", state, wrapping_mode AS "wrappingMode", kek_id AS "kekId", wrapped_dek AS "wrappedDek"
     FROM public.family_data_keys ORDER BY dek_version ASC`,
  );
  const byFamily = new Map<string, StoredFamilyDataKeyRow[]>();
  for (const row of keyRows) {
    const list = byFamily.get(row.familyId) ?? [];
    list.push(row);
    byFamily.set(row.familyId, list);
  }
  const envelopes = new Map<string, FamilyEnvelopeCrypto>();
  let unprovisionedFamilies = 0;
  let invalidKeyRows = 0;
  for (const f of families) {
    const rows = byFamily.get(f.id) ?? [];
    if (!rows.some((r) => r.state === 'active')) unprovisionedFamilies += 1;
    try {
      envelopes.set(f.id, buildFamilyEnvelopeFromRows(masterKeys, f.id, rows));
    } catch {
      invalidKeyRows += 1;
    }
  }
  return { envelopes, unprovisionedFamilies, invalidKeyRows };
}

async function verifyReadyExports(client: pg.Client, masterKeys: HealthMasterKeyRing) {
  const { rows } = await client.query<{
    id: string;
    object_key: string;
    kek_id: string | null;
    wrapped_key: Buffer | null;
  }>(`SELECT id, object_key, kek_id, wrapped_key FROM public.data_exports WHERE status = 'ready'`);
  const readyExportsByKey = new Map<string, ReadyExportVerifyMeta>();
  let invalidExports = 0;
  for (const row of rows) {
    if (!row.object_key || !row.kek_id || !row.wrapped_key) {
      invalidExports += 1;
      continue;
    }
    try {
      unwrapExportDek(masterKeys, { exportId: row.id, kekId: row.kek_id, wrappedKey: row.wrapped_key })
        .export()
        .fill(0);
      readyExportsByKey.set(row.object_key, { id: row.id, kekId: row.kek_id, wrappedKey: row.wrapped_key });
    } catch {
      invalidExports += 1;
    }
  }
  return { readyExportsByKey, invalidExports };
}

function isSpecRowValid(
  spec: HealthTableCryptoSpec,
  row: Record<string, string | null>,
  envelopes: ReadonlyMap<string, FamilyEnvelopeCrypto>,
): boolean {
  const familyId = row.family_id!;
  const ownerId = row[spec.ownerCol]!;
  const env = envelopes.get(familyId);
  if (!env) return false;
  const baseCtx = {
    familyId: familyId.toLowerCase(),
    ownerId: ownerId.toLowerCase(),
    table: spec.table,
    rowId: row.id!.toLowerCase(),
  };

  for (const col of [...spec.textCols, ...spec.numCols]) {
    const val = row[col];
    if (val === null || val === undefined) continue;
    if (!ENC1_TOKEN_RE.test(val)) return false;
    try {
      env.openColumn({ ...baseCtx, column: col }, val);
    } catch {
      return false;
    }
  }
  for (const col of spec.jsonCols) {
    const val = row[col];
    if (val === null || val === undefined) continue;
    if (!ENC1_TOKEN_RE.test(val)) return false;
    try {
      env.openJson({ ...baseCtx, column: col }, val);
    } catch {
      return false;
    }
  }
  if (spec.blindIndex) {
    const h = row[spec.blindIndex.targetCol];
    if (h !== null && h !== undefined && !HMAC1_TOKEN_RE.test(h)) return false;
  }
  return true;
}

async function countBadRowsForSpec(
  client: pg.Client,
  spec: HealthTableCryptoSpec,
  envelopes: ReadonlyMap<string, FamilyEnvelopeCrypto>,
): Promise<number> {
  const cols = new Set([
    'id',
    'family_id',
    spec.ownerCol,
    ...spec.textCols,
    ...spec.numCols,
    ...spec.jsonCols,
  ]);
  if (spec.blindIndex) cols.add(spec.blindIndex.targetCol);
  const colSql = [...cols].map((c) => `"${c}"::text AS "${c}"`).join(', ');
  let bad = 0;
  let cursor: string | null = null;
  for (;;) {
    const page: pg.QueryResult<Record<string, string | null>> = await client.query(
      `SELECT ${colSql} FROM "${spec.table}" WHERE ($1::text IS NULL OR id::text > $1) ORDER BY id::text ASC LIMIT 200`,
      [cursor],
    );
    if (page.rows.length === 0) break;
    for (const row of page.rows) {
      if (!isSpecRowValid(spec, row, envelopes)) bad += 1;
    }
    cursor = page.rows[page.rows.length - 1]!.id!;
    if (page.rows.length < 200) break;
  }
  return bad;
}

async function auditSourceDocuments(client: pg.Client) {
  const referencedDocKeys = new Set<string>();
  let badDocs = 0;
  let cursor: string | null = null;
  for (;;) {
    const page: pg.QueryResult<{
      id: string;
      image_key: string | null;
      image_sha256: string | null;
    }> = await client.query(
      `SELECT id::text AS id, image_key, image_sha256 FROM public.source_documents
       WHERE ($1::text IS NULL OR id::text > $1) ORDER BY id::text ASC LIMIT 500`,
      [cursor],
    );
    if (page.rows.length === 0) break;
    for (const doc of page.rows) {
      if (doc.image_key) referencedDocKeys.add(doc.image_key);
      if (doc.image_sha256 !== null && !HMAC1_TOKEN_RE.test(doc.image_sha256)) badDocs += 1;
    }
    cursor = page.rows[page.rows.length - 1]!.id;
    if (page.rows.length < 500) break;
  }
  return { referencedDocKeys, badDocs };
}

// Xác minh 100% DB, data_exports, hàng đợi email và S3 toàn luồng (chỉ abort multipart/xóa mồ côi khi --purge-orphans).
export async function verifyEncryption(opts: {
  client: pg.Client;
  s3: S3Client;
  bucket: string;
  masterKeys: HealthMasterKeyRing;
  enforceChecks?: boolean;
  purgeOrphans?: boolean;
}): Promise<VerifyEncryptionResult> {
  const keys = await loadAndVerifyKeys(opts.client, opts.masterKeys);
  const exportsInfo = await verifyReadyExports(opts.client, opts.masterKeys);
  const invalidQueueEmailJobs = await countInvalidQueueEmailJobs(opts.client, opts.masterKeys);
  const plaintextOrTamperedRows: Record<string, number> = {};

  for (const spec of HEALTH_TABLE_CRYPTO_SPECS) {
    const bad = await countBadRowsForSpec(opts.client, spec, keys.envelopes);
    if (bad > 0) plaintextOrTamperedRows[spec.table] = bad;
  }
  const { referencedDocKeys, badDocs } = await auditSourceDocuments(opts.client);
  if (badDocs > 0) plaintextOrTamperedRows.source_documents = badDocs;

  const s3 = await verifyS3BucketEncryption({
    s3: opts.s3,
    bucket: opts.bucket,
    masterKeys: opts.masterKeys,
    envelopes: keys.envelopes,
    referencedDocKeys,
    readyExportsByKey: exportsInfo.readyExportsByKey,
    purgeOrphans: opts.purgeOrphans ?? false,
  });

  const ok =
    keys.unprovisionedFamilies === 0 &&
    keys.invalidKeyRows === 0 &&
    exportsInfo.invalidExports === 0 &&
    invalidQueueEmailJobs === 0 &&
    Object.keys(plaintextOrTamperedRows).length === 0 &&
    s3.unencryptedObjects === 0 &&
    s3.missingReferencedObjects.length === 0 &&
    s3.orphanObjects.length === 0;

  let checksEnforced = false;
  if (ok && opts.enforceChecks) {
    await applyCiphertextChecks(opts.client);
    checksEnforced = true;
  }

  return {
    ok,
    unprovisionedFamilies: keys.unprovisionedFamilies,
    invalidKeyRows: keys.invalidKeyRows,
    invalidExports: exportsInfo.invalidExports,
    invalidQueueEmailJobs,
    plaintextOrTamperedRows,
    s3,
    checksEnforced,
  };
}
