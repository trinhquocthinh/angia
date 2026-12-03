import {
  buildFamilyEnvelopeFromRows,
  type FamilyEnvelopeCrypto,
  type HealthMasterKeyRing,
} from '@angia/crypto';
import { and, asc, eq, inArray } from 'drizzle-orm';
import { familyDataKeys } from '@src/shared/db/schema/index.js';
import type { FamilyScopedTx } from '@src/shared/db/withFamilyScope.js';

const txCache = new WeakMap<object, Map<string, Promise<FamilyEnvelopeCrypto>>>();

export function loadFamilyEnvelopeCrypto(
  tx: FamilyScopedTx,
  ring: HealthMasterKeyRing,
  familyId: string,
): Promise<FamilyEnvelopeCrypto> {
  let byFamily = txCache.get(tx);
  if (!byFamily) {
    byFamily = new Map();
    txCache.set(tx, byFamily);
  }
  const cached = byFamily.get(familyId);
  if (cached) return cached;

  const pending = (async () => {
    const rows = await tx
      .select({
        familyId: familyDataKeys.familyId,
        dekVersion: familyDataKeys.dekVersion,
        state: familyDataKeys.state,
        wrappingMode: familyDataKeys.wrappingMode,
        kekId: familyDataKeys.kekId,
        wrappedDek: familyDataKeys.wrappedDek,
      })
      .from(familyDataKeys)
      .where(
        and(eq(familyDataKeys.familyId, familyId), inArray(familyDataKeys.state, ['active', 'decrypt_only'])),
      )
      .orderBy(asc(familyDataKeys.dekVersion));
    return buildFamilyEnvelopeFromRows(ring, familyId, rows);
  })().catch((err) => {
    byFamily.delete(familyId);
    throw err;
  });

  byFamily.set(familyId, pending);
  return pending;
}
