import type { FamilyScopedTx } from '../../apps/api/src/shared/db/withFamilyScope.js';
import {
  adherencePeriods,
  exerciseNotes,
  labResults,
  measurements,
  painEntries,
  painIssues,
  temperatureReadings,
} from '../../apps/api/src/shared/db/schema/index.js';

export interface FakeHealthSeedContext {
  familyId: string;
  ownerAccountId: string;
  ownerDisplayName: string;
  mainAccountIds: readonly string[];
  now: Date;
  today: string;
}

export const FAKE_VITALS_PAIN_SAMPLES = {
  facility: 'Phòng khám mẫu kiểm thử',
  fixedMedName: 'Vitamin mẫu tổng hợp',
  fixedMedNormalized: 'vitamin mau tong hop',
  labGlucoseName: 'Glucose lúc đói',
  labCholesterolName: 'Cholesterol toàn phần',
  painTitle: 'Căng cơ gối khi lên cầu thang',
  painNoteFirst: 'Theo dõi sau vận động',
  painNoteSecond: 'Ghi nhận buổi sáng',
  exercisePrescribedName: 'Duỗi gối thẳng chân',
  exercisePrescribedBy: 'BS. Mẫu Kiểm Thử',
  exercisePrescribedNote: '3 hiệp x 10 lần mỗi sáng',
  exerciseSelfName: 'Đi bộ đều 20 phút',
  exerciseSelfNote: 'Đi trên mặt phẳng buổi chiều',
} as const;

export function shiftIsoDay(isoDate: string, deltaDays: number): string {
  const date = new Date(`${isoDate}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + deltaDays);
  return date.toISOString().slice(0, 10);
}

export function vnTimestamp(isoDate: string, hhmm: string): Date {
  return new Date(`${isoDate}T${hhmm}:00+07:00`);
}

export function vnToday(now: Date): { today: string; year: number } {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Ho_Chi_Minh',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);
  const get = (type: string) => parts.find((p) => p.type === type)!.value;
  return { today: `${get('year')}-${get('month')}-${get('day')}`, year: Number(get('year')) };
}

export async function seedFakeVitalsAndAdherence(
  tx: FamilyScopedTx,
  ctx: FakeHealthSeedContext,
  profileId: string,
): Promise<void> {
  const base = { familyId: ctx.familyId, healthProfileId: profileId, manualWithoutSource: true };
  await tx.insert(measurements).values([
    {
      ...base,
      kind: 'blood_pressure',
      measuredOn: shiftIsoDay(ctx.today, -7),
      measuredTime: '07:45',
      systolic: '124',
      diastolic: '80',
      pulse: '74',
    },
    {
      ...base,
      kind: 'blood_pressure',
      measuredOn: shiftIsoDay(ctx.today, -1),
      measuredTime: '07:40',
      systolic: '122',
      diastolic: '78',
      pulse: '72',
    },
    {
      ...base,
      kind: 'blood_glucose',
      measuredOn: shiftIsoDay(ctx.today, -7),
      measuredTime: '07:10',
      glucoseValue: '5.6',
      glucoseUnit: 'mmol/L',
    },
    {
      ...base,
      kind: 'blood_glucose',
      measuredOn: shiftIsoDay(ctx.today, -1),
      measuredTime: '07:05',
      glucoseValue: '5.4',
      glucoseUnit: 'mmol/L',
    },
  ]);
  await tx.insert(adherencePeriods).values({
    familyId: ctx.familyId,
    healthProfileId: profileId,
    medicationName: FAKE_VITALS_PAIN_SAMPLES.fixedMedName,
    medicationNameNormalized: FAKE_VITALS_PAIN_SAMPLES.fixedMedNormalized,
    status: 'taking',
    fromDate: shiftIsoDay(ctx.today, -7),
    toDate: null,
    recordedBy: ctx.ownerAccountId,
  });
}

export async function seedFakeLabsAndTemperature(
  tx: FamilyScopedTx,
  ctx: FakeHealthSeedContext,
  profileId: string,
): Promise<void> {
  const resultDate = shiftIsoDay(ctx.today, -14);
  const labBase = {
    familyId: ctx.familyId,
    healthProfileId: profileId,
    resultDate,
    unit: 'mmol/L',
    facility: FAKE_VITALS_PAIN_SAMPLES.facility,
    manualWithoutSource: true,
  };
  await tx.insert(labResults).values([
    {
      ...labBase,
      testName: FAKE_VITALS_PAIN_SAMPLES.labGlucoseName,
      testNameNormalized: 'glucose luc doi',
      value: '5.4',
      referenceRange: '4.0 - 5.6',
    },
    {
      ...labBase,
      testName: FAKE_VITALS_PAIN_SAMPLES.labCholesterolName,
      testNameNormalized: 'cholesterol toan phan',
      value: '4.8',
      referenceRange: '< 5.2',
    },
  ]);
  const yesterday = shiftIsoDay(ctx.today, -1);
  await tx.insert(temperatureReadings).values([
    {
      familyId: ctx.familyId,
      healthProfileId: profileId,
      celsius: '36.7',
      measuredAt: vnTimestamp(yesterday, '07:30'),
      recordedByAccountId: ctx.ownerAccountId,
    },
    {
      familyId: ctx.familyId,
      healthProfileId: profileId,
      celsius: '36.9',
      measuredAt: vnTimestamp(yesterday, '11:30'),
      recordedByAccountId: ctx.ownerAccountId,
    },
  ]);
}

export async function seedFakePainJournal(
  tx: FamilyScopedTx,
  ctx: FakeHealthSeedContext,
  profileId: string,
): Promise<void> {
  const actor = { createdByAccountId: ctx.ownerAccountId, updatedByAccountId: ctx.ownerAccountId };
  const [issue] = await tx
    .insert(painIssues)
    .values({
      familyId: ctx.familyId,
      healthProfileId: profileId,
      region: 'knee',
      side: 'left',
      title: FAKE_VITALS_PAIN_SAMPLES.painTitle,
      locationHmac: 'knee:left',
      status: 'tracking',
      ...actor,
    })
    .returning({ id: painIssues.id });
  const link = { familyId: ctx.familyId, painIssueId: issue!.id, healthProfileId: profileId, ...actor };
  await tx.insert(painEntries).values([
    {
      ...link,
      level: '5',
      recordedAt: vnTimestamp(shiftIsoDay(ctx.today, -5), '19:00'),
      note: FAKE_VITALS_PAIN_SAMPLES.painNoteFirst,
    },
    {
      ...link,
      level: '4',
      recordedAt: vnTimestamp(shiftIsoDay(ctx.today, -1), '08:30'),
      note: FAKE_VITALS_PAIN_SAMPLES.painNoteSecond,
    },
  ]);
  await tx.insert(exerciseNotes).values([
    {
      ...link,
      name: FAKE_VITALS_PAIN_SAMPLES.exercisePrescribedName,
      source: 'prescribed',
      prescriber: FAKE_VITALS_PAIN_SAMPLES.exercisePrescribedBy,
      startDate: shiftIsoDay(ctx.today, -10),
      endDate: null,
      note: FAKE_VITALS_PAIN_SAMPLES.exercisePrescribedNote,
    },
    {
      ...link,
      name: FAKE_VITALS_PAIN_SAMPLES.exerciseSelfName,
      source: 'self',
      prescriber: null,
      startDate: shiftIsoDay(ctx.today, -5),
      endDate: null,
      note: FAKE_VITALS_PAIN_SAMPLES.exerciseSelfNote,
    },
  ]);
}
