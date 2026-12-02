import { and, eq } from 'drizzle-orm';
import type { FamilyScopedTx } from '../../apps/api/src/shared/db/withFamilyScope.js';
import { adherencePeriods, measurements } from '../../apps/api/src/shared/db/schema/index.js';

export function shiftDay(isoDate: string, deltaDays: number) {
  const value = new Date(`${isoDate}T00:00:00Z`);
  value.setUTCDate(value.getUTCDate() + deltaDays);
  return value.toISOString().slice(0, 10);
}

const BP_SAMPLES = [
  { daysAgo: 56, time: '07:40', sys: 152, dia: 92, pulse: 76 },
  { daysAgo: 42, time: '07:30', sys: 148, dia: 90, pulse: 74 },
  { daysAgo: 28, time: '08:05', sys: 144, dia: 88, pulse: 72 },
  { daysAgo: 18, time: '07:50', sys: 138, dia: 84, pulse: 71 },
  { daysAgo: 7, time: '08:00', sys: 136, dia: 82, pulse: 70 },
  { daysAgo: 1, time: '07:45', sys: 134, dia: 82, pulse: 72 },
];

const GLUCOSE_SAMPLES = [
  { daysAgo: 49, time: '07:10', value: '7.1' },
  { daysAgo: 35, time: '07:05', value: '6.8' },
  { daysAgo: 21, time: '07:15', value: '6.5' },
  { daysAgo: 10, time: '07:20', value: '6.2' },
  { daysAgo: 2, time: '07:00', value: '5.9' },
];

async function seedBloodPressure(tx: FamilyScopedTx, familyId: string, profileId: string, today: string) {
  const existing = await tx
    .select({ id: measurements.id })
    .from(measurements)
    .where(and(eq(measurements.healthProfileId, profileId), eq(measurements.kind, 'blood_pressure')));
  if (existing.length >= 4) return;
  await tx.insert(measurements).values(
    BP_SAMPLES.map((s) => ({
      familyId,
      healthProfileId: profileId,
      kind: 'blood_pressure' as const,
      measuredOn: shiftDay(today, -s.daysAgo),
      measuredTime: s.time,
      systolic: String(s.sys),
      diastolic: String(s.dia),
      pulse: String(s.pulse),
      manualWithoutSource: true,
    })),
  );
}

async function seedBloodGlucose(tx: FamilyScopedTx, familyId: string, profileId: string, today: string) {
  const existing = await tx
    .select({ id: measurements.id })
    .from(measurements)
    .where(and(eq(measurements.healthProfileId, profileId), eq(measurements.kind, 'blood_glucose')));
  if (existing.length >= 4) return;
  await tx.insert(measurements).values(
    GLUCOSE_SAMPLES.map((s) => ({
      familyId,
      healthProfileId: profileId,
      kind: 'blood_glucose' as const,
      measuredOn: shiftDay(today, -s.daysAgo),
      measuredTime: s.time,
      glucoseValue: s.value,
      glucoseUnit: 'mmol/L' as const,
      manualWithoutSource: true,
    })),
  );
}

async function seedAdherence(
  tx: FamilyScopedTx,
  familyId: string,
  profileId: string,
  actorId: string,
  today: string,
) {
  const existing = await tx
    .select({ id: adherencePeriods.id })
    .from(adherencePeriods)
    .where(eq(adherencePeriods.healthProfileId, profileId));
  if (existing.length > 0) return;
  await tx.insert(adherencePeriods).values([
    {
      familyId,
      healthProfileId: profileId,
      medicationName: 'Amlodipin',
      medicationNameNormalized: 'amlodipin',
      status: 'stopped',
      fromDate: shiftDay(today, -56),
      toDate: shiftDay(today, -29),
      recordedBy: actorId,
    },
    {
      familyId,
      healthProfileId: profileId,
      medicationName: 'Amlodipin',
      medicationNameNormalized: 'amlodipin',
      status: 'taking',
      fromDate: shiftDay(today, -28),
      toDate: null,
      recordedBy: actorId,
    },
  ]);
}

export async function seedVitalsAndAdherence(
  tx: FamilyScopedTx,
  familyId: string,
  profileId: string,
  actorId: string,
  today: string,
) {
  await seedBloodPressure(tx, familyId, profileId, today);
  await seedBloodGlucose(tx, familyId, profileId, today);
  await seedAdherence(tx, familyId, profileId, actorId, today);
}
