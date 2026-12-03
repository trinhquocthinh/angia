import type { FamilyEnvelopeCrypto } from '@angia/crypto';
import { timelineEventSchema, type TimelineEvent } from '@angia/contracts';
import { and, desc, eq, lte, sql } from 'drizzle-orm';
import { toMeasurement } from '@src/features/measurements/infrastructure/measurementRows.js';
import { measurements } from '@src/shared/db/schema/index.js';
import type { TimelineSourceQuery } from '../application/ports.js';
import { compareTimelineEvents } from '../application/compareTimelineEvents.js';
import type { TimelineScope } from './queryTimelineSource.js';
import { approvedTimelineRecord } from './approvedTimelineRecord.js';

export async function listTimelineMeasurements(
  scope: TimelineScope,
  query: TimelineSourceQuery,
  crypto: FamilyEnvelopeCrypto,
): Promise<TimelineEvent[]> {
  const { tx, familyId, profileId } = scope;
  const rows = await tx
    .select()
    .from(measurements)
    .where(
      and(
        eq(measurements.familyId, familyId),
        eq(measurements.healthProfileId, profileId),
        query.after ? lte(measurements.measuredOn, query.after.date) : undefined,
        sql`(${approvedTimelineRecord(scope, 'measurements')})`,
      ),
    )
    .orderBy(desc(measurements.measuredOn), desc(measurements.createdAt), desc(measurements.id));

  const events = rows.map((row) => {
    const item = toMeasurement(crypto, familyId, row);
    return timelineEventSchema.parse({
      id: item.id,
      date: item.measuredOn,
      time: item.measuredTime,
      kind: 'measurement',
      data: { ...item, createdAt: item.createdAt.toISOString() },
    });
  });

  return events
    .filter((event) => (query.after ? compareTimelineEvents(query.after, event) < 0 : true))
    .sort(compareTimelineEvents)
    .slice(0, query.take);
}
