import { and, eq, gte, sql } from 'drizzle-orm';
import type { FamilyScopedTx } from '../../apps/api/src/shared/db/withFamilyScope.js';
import {
  asNeededDoses,
  labResults,
  medicationCourses,
  prescriptionItems,
  prescriptions,
  temperatureReadings,
} from '../../apps/api/src/shared/db/schema/index.js';
import { seedPainJournal } from './seedHealthPain.js';
import { seedVitalsAndAdherence, shiftDay } from './seedHealthVitals.js';

const vnTimestamp = (date: string, hhmm: string) => new Date(`${date}T${hhmm}:00+07:00`);

const LAB_TEMPLATES = [
  { old: true, name: 'HbA1c', norm: 'hba1c', value: '6.6', unit: '%', range: '4.0 - 6.0' },
  { old: false, name: 'HbA1c', norm: 'hba1c', value: '6.3', unit: '%', range: '4.0 - 6.0' },
  {
    old: false,
    name: 'Glucose lúc đói',
    norm: 'glucose luc doi',
    value: '5.4',
    unit: 'mmol/L',
    range: '4.0 - 5.6',
  },
  {
    old: false,
    name: 'Cholesterol toàn phần',
    norm: 'cholesterol toan phan',
    value: '4.9',
    unit: 'mmol/L',
    range: '< 5.2',
  },
  { old: false, name: 'Triglycerid', norm: 'triglycerid', value: '1.5', unit: 'mmol/L', range: '< 1.7' },
  { old: false, name: 'Creatinin', norm: 'creatinin', value: '72', unit: 'µmol/L', range: '45 - 84' },
];

async function seedLabResults(tx: FamilyScopedTx, familyId: string, profileId: string, today: string) {
  const existing = await tx
    .select({ id: labResults.id })
    .from(labResults)
    .where(eq(labResults.healthProfileId, profileId));
  if (existing.length > 0) return;
  const oldDate = shiftDay(today, -90);
  const newDate = shiftDay(today, -14);
  await tx.insert(labResults).values(
    LAB_TEMPLATES.map((r) => ({
      familyId,
      healthProfileId: profileId,
      resultDate: r.old ? oldDate : newDate,
      testName: r.name,
      testNameNormalized: r.norm,
      value: r.value,
      unit: r.unit,
      referenceRange: r.range,
      facility: 'BV Nhân dân Gia Định',
      manualWithoutSource: true,
    })),
  );
}

async function seedTemperatures(
  tx: FamilyScopedTx,
  familyId: string,
  profileId: string,
  actorId: string,
  today: string,
) {
  const existing = await tx
    .select({ id: temperatureReadings.id })
    .from(temperatureReadings)
    .where(
      and(
        eq(temperatureReadings.healthProfileId, profileId),
        gte(temperatureReadings.measuredAt, vnTimestamp(today, '00:00')),
      ),
    );
  if (existing.length > 0) return;
  const samples = [
    { celsius: '36.8', time: '07:30' },
    { celsius: '37.6', time: '09:45' },
    { celsius: '38.2', time: '11:30' },
  ];
  await tx.insert(temperatureReadings).values(
    samples.map((s) => ({
      familyId,
      healthProfileId: profileId,
      celsius: s.celsius,
      measuredAt: vnTimestamp(today, s.time),
      recordedByAccountId: actorId,
    })),
  );
}

async function createAsNeededCourse(
  tx: FamilyScopedTx,
  familyId: string,
  profileId: string,
  issuedDate: string,
) {
  const [rx] = await tx
    .insert(prescriptions)
    .values({
      familyId,
      healthProfileId: profileId,
      issuedDate,
      facility: 'Phòng khám Gia Đình',
      diagnosis: 'Đơn mẫu xem UI thuốc Khi cần',
      manualWithoutSource: true,
    })
    .returning({ id: prescriptions.id });
  const [item] = await tx
    .insert(prescriptionItems)
    .values({
      familyId,
      prescriptionId: rx!.id,
      position: 0,
      name: 'Paracetamol',
      nameNormalized: 'paracetamol',
      strength: '250 mg',
      quantityPerDose: '1',
      doseUnit: 'gói',
      slots: ['as_needed'],
      longTerm: true,
      minIntervalText: 'cách 4–6 giờ',
    })
    .returning({ id: prescriptionItems.id });
  const [course] = await tx
    .insert(medicationCourses)
    .values({
      familyId,
      healthProfileId: profileId,
      prescriptionItemId: item!.id,
      source: 'prescription',
      name: 'Paracetamol',
      nameNormalized: 'paracetamol',
      strength: '250 mg',
      quantityPerDose: '1',
      doseUnit: 'gói',
      slots: ['as_needed'],
      startDate: issuedDate,
      endDate: null,
      status: 'active',
    })
    .returning({ id: medicationCourses.id });
  return course!.id;
}

async function seedAsNeeded(
  tx: FamilyScopedTx,
  familyId: string,
  profileId: string,
  actorId: string,
  today: string,
) {
  const existing = await tx
    .select({ id: medicationCourses.id })
    .from(medicationCourses)
    .where(
      and(
        eq(medicationCourses.healthProfileId, profileId),
        eq(medicationCourses.status, 'active'),
        sql`${medicationCourses.slots} = ARRAY['as_needed']::text[]`,
      ),
    );
  if (existing.length > 0) return;
  const courseId = await createAsNeededCourse(tx, familyId, profileId, shiftDay(today, -5));
  await tx.insert(asNeededDoses).values({
    familyId,
    healthProfileId: profileId,
    medicationCourseId: courseId,
    givenAt: vnTimestamp(today, '08:15'),
    quantity: '1',
    unit: 'gói',
    recordedByAccountId: actorId,
  });
}

export async function seedHealthProfileData(
  tx: FamilyScopedTx,
  familyId: string,
  profile: { id: string; displayName: string; birthYear: number | null; vitalsEnabled: boolean | null },
  actorId: string,
  today: string,
) {
  const year = Number(today.slice(0, 4));
  const showsVitals =
    profile.vitalsEnabled === true || profile.birthYear === null || year - profile.birthYear >= 18;
  if (showsVitals) await seedVitalsAndAdherence(tx, familyId, profile.id, actorId, today);
  await seedLabResults(tx, familyId, profile.id, today);
  await seedTemperatures(tx, familyId, profile.id, actorId, today);
  await seedAsNeeded(tx, familyId, profile.id, actorId, today);
  const painIssueId = await seedPainJournal(tx, familyId, profile.id, actorId, today);
  return {
    displayName: profile.displayName,
    showsVitals,
    urls: {
      health: showsVitals ? `/profiles/${profile.id}?section=health` : null,
      labs: `/profiles/${profile.id}/lab-results`,
      timelineTemp: `/profiles/${profile.id}/timeline`,
      medications: `/profiles/${profile.id}/medications`,
      pain: `/profiles/${profile.id}/pain`,
      painDetail: `/profiles/${profile.id}/pain/${painIssueId}`,
    },
  };
}
