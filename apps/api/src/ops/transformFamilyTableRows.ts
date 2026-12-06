import { canonicalizeNumericString, type ColumnAadContext, type FamilyEnvelopeCrypto } from '@angia/crypto';
import type pg from 'pg';
import {
  ENC1_TOKEN_RE,
  HEALTH_TABLE_CRYPTO_SPECS,
  HMAC1_TOKEN_RE,
  type HealthTableCryptoSpec,
} from './healthTableCryptoSpecs.js';

const BATCH_SIZE = 100;
const ENC1_PG_RE = '^enc1\\.[1-9][0-9]{0,4}\\.[A-Za-z0-9_-]{38,}$';
const HMAC1_PG_RE = '^hmac1\\.[0-9a-f]{64}$';

function aadCtx(
  familyId: string,
  ownerId: string,
  table: string,
  rowId: string,
  column: string,
): ColumnAadContext {
  return {
    familyId: familyId.toLowerCase(),
    ownerId: ownerId.toLowerCase(),
    table,
    rowId: rowId.toLowerCase(),
    column,
  };
}

function isEncryptedTarget(raw: string, reencryptToActive: boolean, activePrefix: string): boolean {
  if (!ENC1_TOKEN_RE.test(raw)) return false;
  return reencryptToActive ? raw.startsWith(activePrefix) : true;
}

function transformTextOrNum(
  envelope: FamilyEnvelopeCrypto,
  ctx: ColumnAadContext,
  raw: string,
  isNum: boolean,
  reencryptToActive: boolean,
): { plain: string; nextToken: string | null } {
  const activePrefix = `enc1.${envelope.activeVersion}.`;
  if (ENC1_TOKEN_RE.test(raw)) {
    const plain = envelope.openColumn(ctx, raw);
    if (isEncryptedTarget(raw, reencryptToActive, activePrefix)) return { plain, nextToken: null };
    const value = isNum ? canonicalizeNumericString(plain) : plain;
    return { plain, nextToken: envelope.sealColumn(ctx, value) };
  }
  const value = isNum ? canonicalizeNumericString(raw) : raw;
  return { plain: raw, nextToken: envelope.sealColumn(ctx, value) };
}

function transformJsonCol(
  envelope: FamilyEnvelopeCrypto,
  ctx: ColumnAadContext,
  raw: string,
  reencryptToActive: boolean,
): string | null {
  const activePrefix = `enc1.${envelope.activeVersion}.`;
  if (ENC1_TOKEN_RE.test(raw)) {
    if (isEncryptedTarget(raw, reencryptToActive, activePrefix)) return null;
    return envelope.sealJson(ctx, envelope.openJson(ctx, raw));
  }
  return envelope.sealJson(ctx, JSON.parse(raw));
}

/** @public Dùng chung với scripts/ops/sealSeedRow.ts (ngoài workspace api). */
export function computeUpdatesForRow(
  envelope: FamilyEnvelopeCrypto,
  familyId: string,
  spec: HealthTableCryptoSpec,
  row: Record<string, string | null>,
  reencryptToActive: boolean,
): Record<string, string> {
  const rowId = row.id!;
  const ownerId = row[spec.ownerCol]!;
  const updates: Record<string, string> = {};
  const plainValues: Record<string, string> = {};

  for (const [cols, isNum] of [
    [spec.textCols, false],
    [spec.numCols, true],
  ] as const) {
    for (const col of cols) {
      const raw = row[col];
      if (raw === null || raw === undefined) continue;
      const res = transformTextOrNum(
        envelope,
        aadCtx(familyId, ownerId, spec.table, rowId, col),
        raw,
        isNum,
        reencryptToActive,
      );
      plainValues[col] = res.plain;
      if (res.nextToken !== null) updates[col] = res.nextToken;
    }
  }
  for (const col of spec.jsonCols) {
    const raw = row[col];
    if (raw === null || raw === undefined) continue;
    const nextToken = transformJsonCol(
      envelope,
      aadCtx(familyId, ownerId, spec.table, rowId, col),
      raw,
      reencryptToActive,
    );
    if (nextToken !== null) updates[col] = nextToken;
  }
  if (spec.blindIndex) {
    const current = row[spec.blindIndex.targetCol];
    const sourcePlain = spec.blindIndex.sourceCols
      .map((c) => plainValues[c] ?? '')
      .join(spec.blindIndex.separator ?? '');
    const desired = envelope.blindIndex(spec.table, spec.blindIndex.targetCol, sourcePlain);
    if (reencryptToActive || !current || !HMAC1_TOKEN_RE.test(current)) {
      if (current !== desired) updates[spec.blindIndex.targetCol] = desired;
    }
  }
  return updates;
}

async function applyRowUpdate(
  client: pg.Client,
  table: string,
  rowId: string,
  updates: Record<string, string>,
): Promise<boolean> {
  const entries = Object.entries(updates);
  if (entries.length === 0) return false;
  const assignments = entries.map(([col], idx) => `"${col}" = $${idx + 2}`).join(', ');
  await client.query(`UPDATE "${table}" SET ${assignments} WHERE id = $1`, [
    rowId,
    ...entries.map(([, v]) => v),
  ]);
  return true;
}

function buildSelectQuery(spec: HealthTableCryptoSpec, reencryptToActive: boolean): string {
  const selectCols = new Set(['id', spec.ownerCol, ...spec.textCols, ...spec.numCols, ...spec.jsonCols]);
  if (spec.blindIndex) selectCols.add(spec.blindIndex.targetCol);
  const colSql = [...selectCols].map((col) => `"${col}"::text AS "${col}"`).join(', ');
  if (reencryptToActive) {
    return `SELECT ${colSql} FROM "${spec.table}" WHERE family_id = $1 AND id > $2 ORDER BY id ASC LIMIT $3 FOR UPDATE`;
  }
  const encCols = [...spec.textCols, ...spec.numCols, ...spec.jsonCols];
  const predicates = encCols.map((c) => `("${c}" IS NOT NULL AND "${c}"::text !~ '${ENC1_PG_RE}')`);
  if (spec.blindIndex) {
    predicates.push(
      `("${spec.blindIndex.targetCol}" IS NOT NULL AND "${spec.blindIndex.targetCol}"::text !~ '${HMAC1_PG_RE}')`,
    );
  }
  return `SELECT ${colSql} FROM "${spec.table}" WHERE family_id = $1 AND id > $2 AND (${predicates.join(' OR ')}) ORDER BY id ASC LIMIT $3 FOR UPDATE`;
}

async function processTableForFamily(
  client: pg.Client,
  envelope: FamilyEnvelopeCrypto,
  spec: HealthTableCryptoSpec,
  reencryptToActive: boolean,
): Promise<number> {
  let cursor = '00000000-0000-0000-0000-000000000000';
  let updatedCount = 0;
  const query = buildSelectQuery(spec, reencryptToActive);
  while (true) {
    await client.query('BEGIN');
    let rows: Record<string, string | null>[] = [];
    try {
      const res = await client.query<Record<string, string | null>>(query, [
        envelope.familyId,
        cursor,
        BATCH_SIZE,
      ]);
      rows = res.rows;
      for (const row of rows) {
        const updates = computeUpdatesForRow(envelope, envelope.familyId, spec, row, reencryptToActive);
        if (await applyRowUpdate(client, spec.table, row.id!, updates)) updatedCount += 1;
      }
      await client.query('COMMIT');
    } catch (error) {
      await client.query('ROLLBACK').catch(() => {});
      throw error;
    }
    if (rows.length < BATCH_SIZE) break;
    cursor = rows.at(-1)!.id!;
  }
  return updatedCount;
}

export async function updateImmutableSourceDocHashes(
  client: pg.Client,
  updates: ReadonlyArray<{ readonly id: string; readonly imageSha256: string }>,
): Promise<void> {
  if (updates.length === 0) return;
  await client.query('BEGIN');
  try {
    await client.query(
      'ALTER TABLE public.source_documents DISABLE TRIGGER source_documents_image_immutable',
    );
    for (const item of updates) {
      await client.query('UPDATE public.source_documents SET image_sha256 = $2 WHERE id = $1', [
        item.id,
        item.imageSha256,
      ]);
    }
    await client.query('ALTER TABLE public.source_documents ENABLE TRIGGER source_documents_image_immutable');
    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    throw error;
  }
}

async function encryptSourceDocHashes(client: pg.Client, envelope: FamilyEnvelopeCrypto): Promise<number> {
  const { rows } = await client.query<{ id: string; image_sha256: string }>(
    `SELECT id, image_sha256 FROM source_documents
     WHERE family_id = $1 AND image_sha256 IS NOT NULL AND image_sha256 !~ $2`,
    [envelope.familyId, HMAC1_PG_RE],
  );
  if (rows.length === 0) return 0;
  const updates = rows.map((row) => ({
    id: row.id,
    imageSha256: envelope.sha256BlindIndex('source_documents', 'image_sha256', row.image_sha256),
  }));
  await updateImmutableSourceDocHashes(client, updates);
  return updates.length;
}

export async function transformFamilyTableRows(opts: {
  client: pg.Client;
  envelope: FamilyEnvelopeCrypto;
  reencryptToActive: boolean;
}): Promise<number> {
  let rowsUpdated = 0;
  for (const spec of HEALTH_TABLE_CRYPTO_SPECS) {
    rowsUpdated += await processTableForFamily(opts.client, opts.envelope, spec, opts.reencryptToActive);
  }
  if (!opts.reencryptToActive) {
    rowsUpdated += await encryptSourceDocHashes(opts.client, opts.envelope);
  }
  return rowsUpdated;
}
