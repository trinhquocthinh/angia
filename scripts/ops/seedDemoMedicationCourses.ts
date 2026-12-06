import { and, eq, inArray, sql } from 'drizzle-orm';
import { medicationCourses, prescriptionItems } from '../../apps/api/src/shared/db/schema/index.js';
import { buildDemoMedications } from './buildDemoMedications.js';
import { shiftIsoDay } from './seedFakeFamilyVitalsAndPain.js';
import type { SeedDemoContext } from './SeedDemoContext.js';

export async function seedDemoMedicationCourses(ctx: SeedDemoContext, prescriptionId: string) {
  const courses = [];
  for (const [position, medication] of buildDemoMedications(ctx.timeline.length).entries()) {
    const prescriptionItemId = (await ctx.writer.insert(prescriptionItems, {
      ...medication,
      familyId: ctx.familyId,
      prescriptionId,
      position,
      nameNormalized: '',
    }))!;
    let id: string | undefined;
    if (medication.longTerm) {
      const [existing] = await ctx.tx
        .select({ id: medicationCourses.id })
        .from(medicationCourses)
        .where(
          and(
            eq(medicationCourses.familyId, ctx.familyId),
            eq(medicationCourses.healthProfileId, ctx.profileId),
            inArray(
              medicationCourses.nameNormalized,
              ctx.envelope.blindIndexAllVersions('medication_courses', 'name_normalized', medication.name),
            ),
            eq(medicationCourses.status, 'active'),
            sql`${medicationCourses.slots} = ARRAY['as_needed']::text[]`,
          ),
        );
      id = existing?.id;
    }
    id ??= await ctx.writer.insert(medicationCourses, {
      familyId: ctx.familyId,
      healthProfileId: ctx.profileId,
      prescriptionItemId,
      source: 'prescription',
      name: medication.name,
      nameNormalized: '',
      strength: medication.strength,
      quantityPerDose: medication.quantityPerDose,
      doseUnit: medication.doseUnit,
      slots: medication.slots,
      startDate: ctx.timeline[0]!.date,
      endDate: medication.longTerm ? null : shiftIsoDay(ctx.today, 27),
      status: 'active',
      userIntervalText: medication.minIntervalText,
    });
    courses.push({ ...medication, courseId: id! });
  }
  return courses;
}
