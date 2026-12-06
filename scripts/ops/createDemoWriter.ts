import type { FamilyEnvelopeCrypto } from '@angia/crypto';
import { getTableColumns, getTableName, sql } from 'drizzle-orm';
import type { PgTable } from 'drizzle-orm/pg-core';
import { newId } from '../../apps/api/src/shared/db/schema/newId.js';
import type { FamilyScopedTx } from '../../apps/api/src/shared/db/withFamilyScope.js';
import { sealSeedRow } from './sealSeedRow.js';

export function createDemoWriter(tx: FamilyScopedTx, envelope: FamilyEnvelopeCrypto) {
  const counts: Record<string, number> = {};
  async function insert<T extends PgTable>(table: T, row: T['$inferInsert'], ignoreConflict = false) {
    const idColumn = getTableColumns(table).id;
    const tableName = getTableName(table);
    const values = sealSeedRow(envelope, tableName, { ...row, ...(idColumn ? { id: newId() } : {}) });
    const query = tx.insert(table).values(values);
    const result = await (ignoreConflict ? query.onConflictDoNothing() : query).returning({
      id: idColumn ?? sql<string>`null::text`,
    });
    counts[tableName] = (counts[tableName] ?? 0) + result.length;
    const insertedId = result[0]?.id;
    return typeof insertedId === 'string' ? insertedId : undefined;
  }
  return { insert, counts };
}
