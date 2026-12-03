import type { FamilyScopedTx } from '../../apps/api/src/shared/db/withFamilyScope.js';
import {
  asNeededDoses,
  doseConfirmations,
  doseSlots,
  medicationCourses,
  prescriptionItems,
  prescriptions,
  reminderRecipients,
  reminders,
  revisitReminders,
  temperatureReadings,
} from '../../apps/api/src/shared/db/schema/index.js';
import { FAKE_DEPENDENT_PROFILE_NAMES } from './generateFakeCredentials.js';
import {
  FAKE_VITALS_PAIN_SAMPLES,
  seedFakeLabsAndTemperature,
  seedFakePainJournal,
  seedFakeVitalsAndAdherence,
  shiftIsoDay,
  vnTimestamp,
  type FakeHealthSeedContext,
} from './seedFakeFamilyVitalsAndPain.js';

export interface FakeHealthProfileTarget {
  id: string;
  isMinor: boolean;
}

export interface SeedFakeFamilyHealthInput extends FakeHealthSeedContext {
  profiles: readonly FakeHealthProfileTarget[];
}

const MED_SAMPLES = {
  diagnosis: 'Đơn mẫu kiểm thử',
  asNeededMedName: 'Paracetamol mẫu',
  asNeededMedNormalized: 'paracetamol mau',
  asNeededInterval: 'Cách 4-6 giờ',
} as const;

export const FAKE_HEALTH_SAMPLE_TEXTS: readonly string[] = [
  ...Object.values(FAKE_VITALS_PAIN_SAMPLES),
  ...Object.values(MED_SAMPLES),
  ...Object.values(FAKE_DEPENDENT_PROFILE_NAMES),
];

const STANDARD_DOSE = { strength: '500 mg', quantityPerDose: '1', doseUnit: 'viên' } as const;

async function seedPrescriptionAndItems(
  tx: FamilyScopedTx,
  ctx: FakeHealthSeedContext,
  profileId: string,
  issuedDate: string,
): Promise<{ fixedItemId: string; asNeededItemId: string }> {
  const [rx] = await tx
    .insert(prescriptions)
    .values({
      familyId: ctx.familyId,
      healthProfileId: profileId,
      issuedDate,
      revisitDate: ctx.today,
      facility: FAKE_VITALS_PAIN_SAMPLES.facility,
      diagnosis: MED_SAMPLES.diagnosis,
      manualWithoutSource: true,
    })
    .returning({ id: prescriptions.id });
  const base = { familyId: ctx.familyId, prescriptionId: rx!.id, ...STANDARD_DOSE };
  const items = await tx
    .insert(prescriptionItems)
    .values([
      {
        ...base,
        position: 0,
        name: FAKE_VITALS_PAIN_SAMPLES.fixedMedName,
        nameNormalized: FAKE_VITALS_PAIN_SAMPLES.fixedMedNormalized,
        slots: ['morning', 'evening'],
        durationDays: 30,
        longTerm: false,
      },
      {
        ...base,
        position: 1,
        name: MED_SAMPLES.asNeededMedName,
        nameNormalized: MED_SAMPLES.asNeededMedNormalized,
        slots: ['as_needed'],
        durationDays: null,
        longTerm: true,
        minIntervalText: MED_SAMPLES.asNeededInterval,
      },
    ])
    .returning({ id: prescriptionItems.id, position: prescriptionItems.position });
  return {
    fixedItemId: items.find((i) => i.position === 0)!.id,
    asNeededItemId: items.find((i) => i.position === 1)!.id,
  };
}

async function seedActiveCourses(
  tx: FamilyScopedTx,
  ctx: FakeHealthSeedContext,
  profileId: string,
  issuedDate: string,
  ids: { fixedItemId: string; asNeededItemId: string },
): Promise<{ fixedCourseId: string; asNeededCourseId: string }> {
  const base = {
    familyId: ctx.familyId,
    healthProfileId: profileId,
    source: 'prescription' as const,
    ...STANDARD_DOSE,
    startDate: issuedDate,
    status: 'active' as const,
  };
  const courses = await tx
    .insert(medicationCourses)
    .values([
      {
        ...base,
        prescriptionItemId: ids.fixedItemId,
        name: FAKE_VITALS_PAIN_SAMPLES.fixedMedName,
        nameNormalized: FAKE_VITALS_PAIN_SAMPLES.fixedMedNormalized,
        slots: ['morning', 'evening'],
        endDate: shiftIsoDay(ctx.today, 23),
      },
      {
        ...base,
        prescriptionItemId: ids.asNeededItemId,
        name: MED_SAMPLES.asNeededMedName,
        nameNormalized: MED_SAMPLES.asNeededMedNormalized,
        slots: ['as_needed'],
        endDate: null,
      },
    ])
    .returning({ id: medicationCourses.id, slots: medicationCourses.slots });
  return {
    fixedCourseId: courses.find((c) => c.slots.includes('morning'))!.id,
    asNeededCourseId: courses.find((c) => c.slots.includes('as_needed'))!.id,
  };
}

async function seedSlotsAndReminders(
  tx: FamilyScopedTx,
  ctx: FakeHealthSeedContext,
  profileId: string,
  fixedCourseId: string,
): Promise<string> {
  const scope = { familyId: ctx.familyId, healthProfileId: profileId };
  await tx.insert(doseSlots).values([
    { ...scope, slot: 'morning', timeOfDay: '07:30' },
    { ...scope, slot: 'evening', timeOfDay: '20:00' },
  ]);
  await tx
    .insert(reminderRecipients)
    .values(ctx.mainAccountIds.map((accountId) => ({ ...scope, accountId })));
  const medications = JSON.stringify([
    { courseId: fixedCourseId, name: FAKE_VITALS_PAIN_SAMPLES.fixedMedName, ...STANDARD_DOSE },
  ]);
  // Đặt sentAt = now để worker không gửi Push giả tới thiết bị thật.
  const rows = await tx
    .insert(reminders)
    .values([
      {
        ...scope,
        date: ctx.today,
        slot: 'morning',
        scheduledAt: vnTimestamp(ctx.today, '07:30'),
        medications,
        sentAt: ctx.now,
      },
      {
        ...scope,
        date: ctx.today,
        slot: 'evening',
        scheduledAt: vnTimestamp(ctx.today, '20:00'),
        medications,
        sentAt: ctx.now,
      },
    ])
    .returning({ id: reminders.id, slot: reminders.slot });
  return rows.find((r) => r.slot === 'morning')!.id;
}

async function seedConfirmationsAndRevisit(
  tx: FamilyScopedTx,
  ctx: FakeHealthSeedContext,
  profileId: string,
  morningReminderId: string,
  asNeededCourseId: string,
): Promise<void> {
  const scope = { familyId: ctx.familyId, healthProfileId: profileId };
  await tx.insert(doseConfirmations).values({
    ...scope,
    date: ctx.today,
    slot: 'morning',
    reminderId: morningReminderId,
    confirmedByAccountId: ctx.ownerAccountId,
    confirmedByName: ctx.ownerDisplayName,
    confirmedAt: ctx.now,
  });
  await tx.insert(asNeededDoses).values({
    ...scope,
    medicationCourseId: asNeededCourseId,
    givenAt: vnTimestamp(shiftIsoDay(ctx.today, -1), '08:15'),
    quantity: '1',
    unit: 'viên',
    recordedByAccountId: ctx.ownerAccountId,
  });
  await tx.insert(revisitReminders).values({
    ...scope,
    revisitDate: ctx.today,
    offsetKind: 'same_day',
    sendDate: ctx.today,
    scheduledAt: vnTimestamp(ctx.today, '06:00'),
    sentAt: ctx.now,
  });
}

export async function seedFakeFamilyHealth(
  tx: FamilyScopedTx,
  input: SeedFakeFamilyHealthInput,
): Promise<void> {
  const issuedDate = shiftIsoDay(input.today, -7);
  const yesterday = shiftIsoDay(input.today, -1);
  for (const profile of input.profiles) {
    if (profile.isMinor) {
      await tx.insert(temperatureReadings).values({
        familyId: input.familyId,
        healthProfileId: profile.id,
        celsius: '36.7',
        measuredAt: vnTimestamp(yesterday, '07:30'),
        recordedByAccountId: input.ownerAccountId,
      });
      continue;
    }
    const itemIds = await seedPrescriptionAndItems(tx, input, profile.id, issuedDate);
    const courseIds = await seedActiveCourses(tx, input, profile.id, issuedDate, itemIds);
    const morningId = await seedSlotsAndReminders(tx, input, profile.id, courseIds.fixedCourseId);
    await seedConfirmationsAndRevisit(tx, input, profile.id, morningId, courseIds.asNeededCourseId);
    await seedFakeVitalsAndAdherence(tx, input, profile.id);
    await seedFakeLabsAndTemperature(tx, input, profile.id);
    await seedFakePainJournal(tx, input, profile.id);
  }
}
