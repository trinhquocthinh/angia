import type { FamilyEnvelopeCrypto } from '@angia/crypto';
import { and, asc, between, eq, sql } from 'drizzle-orm';
import { measurements } from '@src/shared/db/schema/index.js';
import type { FamilyScopedTx } from '@src/shared/db/withFamilyScope.js';
import type { Measurement, MeasurementKind } from '../domain/Measurement.js';
import { toDbKind, toMeasurement } from './measurementRows.js';

const compareText = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

// SPEC-020: dùng chỉ mục (health_profile_id, kind, measured_on); cũ nhất trước — sort giờ trên RAM sau giải mã.
// SPEC-024 (bản tóm tắt tái khám) gọi với kind undefined để lấy mọi loại số đo.
export async function listMeasurementsBetween(
  tx: FamilyScopedTx,
  familyId: string,
  profileId: string,
  kind: MeasurementKind | undefined,
  from: string,
  to: string,
  crypto: FamilyEnvelopeCrypto,
): Promise<Measurement[]> {
  const rows = await tx
    .select({
      row: measurements,
      createdKey: sql<string>`to_char(${measurements.createdAt} AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"')`,
    })
    .from(measurements)
    .where(
      and(
        eq(measurements.familyId, familyId),
        eq(measurements.healthProfileId, profileId),
        kind === undefined ? undefined : eq(measurements.kind, toDbKind(kind)),
        between(measurements.measuredOn, from, to),
      ),
    )
    .orderBy(asc(measurements.measuredOn), asc(measurements.createdAt), asc(measurements.id));

  return rows
    .map(({ row, createdKey }) => ({ item: toMeasurement(crypto, familyId, row), createdKey }))
    .sort(
      (a, b) =>
        compareText(a.item.measuredOn, b.item.measuredOn) ||
        Number(a.item.measuredTime !== null) - Number(b.item.measuredTime !== null) ||
        compareText(a.item.measuredTime ?? '', b.item.measuredTime ?? '') ||
        compareText(a.createdKey, b.createdKey) ||
        compareText(a.item.id, b.item.id),
    )
    .map((entry) => entry.item);
}
