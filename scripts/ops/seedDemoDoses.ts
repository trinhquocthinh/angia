import { and, eq } from 'drizzle-orm';
import {
  asNeededDoses,
  doseConfirmations,
  doseSlots,
  reminderRecipients,
  reminders,
} from '../../apps/api/src/shared/db/schema/index.js';
import type { seedDemoMedicationCourses } from './seedDemoMedicationCourses.js';
import { vnTimestamp } from './seedFakeFamilyVitalsAndPain.js';
import type { SeedDemoContext } from './SeedDemoContext.js';

type Courses = Awaited<ReturnType<typeof seedDemoMedicationCourses>>;

async function seedDay(ctx: SeedDemoContext, day: SeedDemoContext['timeline'][number], courses: Courses) {
  const scope = { familyId: ctx.familyId, healthProfileId: ctx.profileId };
  for (const slot of day.slots) {
    const medications = courses
      .filter((c) => c.slots.includes(slot.slot))
      .map((c) => ({
        courseId: c.courseId,
        name: c.name,
        strength: c.strength,
        quantityPerDose: c.quantityPerDose,
        doseUnit: c.doseUnit,
      }));
    let reminderId = await ctx.writer.insert(
      reminders,
      {
        ...scope,
        date: day.date,
        slot: slot.slot,
        scheduledAt: slot.scheduledAt,
        sentAt: slot.scheduledAt,
        medications: JSON.stringify(medications),
      },
      true,
    );
    if (!reminderId) {
      const [existing] = await ctx.tx
        .select({ id: reminders.id })
        .from(reminders)
        .where(
          and(
            eq(reminders.familyId, ctx.familyId),
            eq(reminders.healthProfileId, ctx.profileId),
            eq(reminders.date, day.date),
            eq(reminders.slot, slot.slot),
          ),
        );
      reminderId = existing?.id;
    }
    if (slot.confirmedAt)
      await ctx.writer.insert(
        doseConfirmations,
        {
          ...scope,
          date: day.date,
          slot: slot.slot,
          reminderId: reminderId ?? null,
          confirmedByAccountId: ctx.actor.id,
          confirmedByName: ctx.actor.displayName,
          confirmedAt: slot.confirmedAt,
        },
        true,
      );
  }
}

export async function seedDemoDoses(ctx: SeedDemoContext, courses: Courses) {
  const scope = { familyId: ctx.familyId, healthProfileId: ctx.profileId };
  for (const [slot, timeOfDay] of [
    ['morning', '07:30'],
    ['evening', '20:00'],
  ] as const) {
    await ctx.writer.insert(doseSlots, { ...scope, slot, timeOfDay }, true);
  }
  for (const accountId of ctx.mainAccountIds)
    await ctx.writer.insert(reminderRecipients, { ...scope, accountId }, true);
  for (const day of ctx.timeline) {
    await seedDay(ctx, day, courses);
    if (day.index % 5 === 2)
      await ctx.writer.insert(asNeededDoses, {
        ...scope,
        medicationCourseId: courses.find((c) => c.longTerm)!.courseId,
        givenAt: vnTimestamp(day.date, '12:00'),
        quantity: '1',
        unit: 'viên',
        recordedByAccountId: ctx.actor.id,
      });
  }
}
