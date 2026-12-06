import { and, eq } from 'drizzle-orm';
import { measurements, temperatureReadings } from '../../apps/api/src/shared/db/schema/index.js';
import { vnTimestamp } from './seedFakeFamilyVitalsAndPain.js';
import type { SeedDemoContext } from './SeedDemoContext.js';

export async function seedDemoVitals(ctx: SeedDemoContext, isChild: boolean) {
  const scope = { familyId: ctx.familyId, healthProfileId: ctx.profileId };
  const base = { ...scope, manualWithoutSource: true };
  // Nhà chỉ có trẻ em không có extraction làm dấu; đối chiếu mốc đo để chạy lại không nhân đôi.
  const existing = isChild
    ? await ctx.tx
        .select({ measuredAt: temperatureReadings.measuredAt })
        .from(temperatureReadings)
        .where(
          and(
            eq(temperatureReadings.familyId, ctx.familyId),
            eq(temperatureReadings.healthProfileId, ctx.profileId),
          ),
        )
    : [];
  const measuredTimes = new Set(existing.map((r) => r.measuredAt.getTime()));
  for (const day of ctx.timeline) {
    if (day.index % (isChild ? 2 : 4) === 0 && !measuredTimes.has(vnTimestamp(day.date, '07:00').getTime()))
      await ctx.writer.insert(temperatureReadings, {
        ...scope,
        celsius: String(day.temperature),
        measuredAt: vnTimestamp(day.date, '07:00'),
        recordedByAccountId: isChild ? ctx.ownerAccountId : ctx.actor.id,
      });
    if (isChild) continue;
    for (const measuredTime of day.index % 3 === 0 ? ['07:15', '19:30'] : ['07:15']) {
      await ctx.writer.insert(measurements, {
        ...base,
        kind: 'blood_pressure',
        measuredOn: day.date,
        measuredTime,
        systolic: String(day.systolic + (measuredTime === '19:30' ? 2 : 0)),
        diastolic: String(day.diastolic + (measuredTime === '19:30' ? 1 : 0)),
        pulse: String(day.pulse),
      });
    }
    if (day.index % 2 === 0)
      await ctx.writer.insert(measurements, {
        ...base,
        kind: 'blood_glucose',
        measuredOn: day.date,
        measuredTime: '07:00',
        glucoseValue: String(day.glucose),
        glucoseUnit: 'mmol/L',
      });
  }
}
