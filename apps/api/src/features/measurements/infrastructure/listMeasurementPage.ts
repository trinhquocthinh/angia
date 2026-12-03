import type { FamilyEnvelopeCrypto } from '@angia/crypto';
import { and, desc, eq, lte, sql, type SQL } from 'drizzle-orm';
import { measurements } from '@src/shared/db/schema/index.js';
import type { FamilyScopedTx } from '@src/shared/db/withFamilyScope.js';
import type { Measurement, MeasurementKind } from '../domain/Measurement.js';
import type { MeasurementPage, MeasurementPageRequest } from '../application/ports.js';
import { toDbKind, toMeasurement } from './measurementRows.js';

const m = measurements;
const compareText = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

function comparePageItem(
  a: { item: Measurement; createdKey: string },
  b: { item: Measurement; createdKey: string },
): number {
  return (
    compareText(b.item.measuredOn, a.item.measuredOn) ||
    Number(b.item.measuredTime !== null) - Number(a.item.measuredTime !== null) ||
    compareText(b.item.measuredTime ?? '', a.item.measuredTime ?? '') ||
    compareText(b.createdKey, a.createdKey) ||
    compareText(b.item.id, a.item.id)
  );
}

// F09a: sort measured_time trên RAM sau giải mã. Cursor thuộc gia đình khác bị RLS ẩn → trang rỗng.
export async function listMeasurementPage(
  tx: FamilyScopedTx,
  familyId: string,
  profileId: string,
  kind: MeasurementKind | undefined,
  { limit, cursor }: MeasurementPageRequest,
  crypto: FamilyEnvelopeCrypto,
): Promise<MeasurementPage> {
  const base: SQL[] = [eq(m.healthProfileId, profileId), eq(m.familyId, familyId)];
  if (kind) base.push(eq(m.kind, toDbKind(kind)));
  if (cursor) {
    const cursorRow = (
      await tx
        .select({ measuredOn: m.measuredOn })
        .from(m)
        .where(and(...base, eq(m.id, cursor)))
    )[0];
    if (!cursorRow) return { items: [], nextCursor: null };
    base.push(lte(m.measuredOn, cursorRow.measuredOn));
  }
  const rows = await tx
    .select({
      row: m,
      createdKey: sql<string>`to_char(${m.createdAt} AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"')`,
    })
    .from(m)
    .where(and(...base))
    .orderBy(desc(m.measuredOn), desc(m.createdAt), desc(m.id));
  const sorted = rows
    .map(({ row, createdKey }) => ({ item: toMeasurement(crypto, familyId, row), createdKey }))
    .sort(comparePageItem);
  const start = cursor ? sorted.findIndex((entry) => entry.item.id === cursor) + 1 : 0;
  const sliced = cursor && start === 0 ? [] : sorted.slice(start);
  const items = sliced.slice(0, limit).map((entry) => entry.item);
  return { items, nextCursor: sliced.length > limit ? items[items.length - 1]!.id : null };
}
