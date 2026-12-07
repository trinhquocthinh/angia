import { z } from 'zod';
import { dailyDoseSlotSchema } from '../prescriptions/prescriptionSchema.js';
import { reminderConfirmationStateShape } from './doseConfirmationSchemas.js';
import { myReminderMedicationSchema } from './myReminderSchemas.js';

export const doseWeekQuerySchema = z
  .object({
    from: z.iso
      .date()
      .refine((date) => new Date(`${date}T00:00:00Z`).getUTCDay() === 1)
      .optional(),
  })
  .meta({ id: 'DoseWeekQuery' });

export const doseWeekSlotSchema = z
  .object({
    reminderId: z.uuid().nullable(),
    slot: dailyDoseSlotSchema,
    scheduledAt: z.iso.datetime(),
    medications: z.array(myReminderMedicationSchema).min(1),
    ...reminderConfirmationStateShape,
  })
  .meta({ id: 'DoseWeekSlot' });
export type DoseWeekSlot = z.infer<typeof doseWeekSlotSchema>;

export const doseWeekProfileSchema = z
  .object({
    profileId: z.uuid(),
    displayName: z.string(),
    birthYear: z.number().int().nullable(),
    slots: z.array(doseWeekSlotSchema),
  })
  .meta({ id: 'DoseWeekProfile' });
export type DoseWeekProfile = z.infer<typeof doseWeekProfileSchema>;

export const doseWeekDaySchema = z
  .object({
    date: z.iso.date(),
    profiles: z.array(doseWeekProfileSchema),
  })
  .meta({ id: 'DoseWeekDay' });
export type DoseWeekDay = z.infer<typeof doseWeekDaySchema>;

export const doseWeekSchema = z
  .object({
    from: z.iso.date(),
    to: z.iso.date(),
    today: z.iso.date(),
    days: z.array(doseWeekDaySchema).length(7),
  })
  .meta({ id: 'DoseWeek' });
export type DoseWeek = z.infer<typeof doseWeekSchema>;
