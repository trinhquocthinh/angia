import {
  canonicalizeNumericString,
  type FamilyEnvelopeCrypto,
  type HealthMasterKeyRing,
} from '@angia/crypto';
import { and, asc, eq, gte, isNull, lte, or, sql } from 'drizzle-orm';
import { openNullableText, openText } from '@src/shared/crypto/clinicalCryptoHelpers.js';
import { loadFamilyEnvelopeCrypto } from '@src/shared/crypto/loadFamilyEnvelopeCrypto.js';
import {
  doseConfirmations,
  doseSlots,
  healthProfiles,
  medicationCourses,
  reminders,
} from '@src/shared/db/schema/index.js';
import { newId } from '@src/shared/db/schema/newId.js';
import type { FamilyScopedTx } from '@src/shared/db/withFamilyScope.js';
import type { DailySlot } from '../domain/DoseSlotConfig.js';
import {
  planTodayReminderReconciliation,
  type ExistingTodayReminder,
  type TodayReminderProfileSnapshot,
  type TodayReminderReconcileAction,
} from '../domain/planTodayReminderReconciliation.js';
import { listEffectiveRecipientIds } from './listEffectiveRecipientIds.js';
import { listFamilyAccounts } from './listFamilyAccounts.js';

const vietnamDayFormat = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Ho_Chi_Minh',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

async function loadExistingToday(
  tx: FamilyScopedTx,
  familyId: string,
  profileId: string,
  today: string,
): Promise<ExistingTodayReminder[]> {
  const rows = await tx
    .select({
      id: reminders.id,
      slot: reminders.slot,
      scheduledAt: reminders.scheduledAt,
      sentAt: reminders.sentAt,
    })
    .from(reminders)
    .where(
      and(
        eq(reminders.familyId, familyId),
        eq(reminders.healthProfileId, profileId),
        eq(reminders.date, today),
      ),
    )
    .orderBy(asc(reminders.id))
    .for('update');
  const confirmed = new Set(
    (
      await tx
        .select({ slot: doseConfirmations.slot })
        .from(doseConfirmations)
        .where(
          and(
            eq(doseConfirmations.familyId, familyId),
            eq(doseConfirmations.healthProfileId, profileId),
            eq(doseConfirmations.date, today),
          ),
        )
    ).map((row) => row.slot),
  );
  return rows.map((row) => ({
    id: row.id,
    slot: row.slot as DailySlot,
    scheduledAt: row.scheduledAt,
    sentAt: row.sentAt,
    hasConfirmation: confirmed.has(row.slot),
  }));
}

async function loadTodayProfileSnapshot(
  tx: FamilyScopedTx,
  familyId: string,
  profileId: string,
  today: string,
  consentConfirmed: boolean,
  crypto: FamilyEnvelopeCrypto,
  masterKeys: HealthMasterKeyRing,
): Promise<TodayReminderProfileSnapshot> {
  const slots = await tx
    .select({ slot: doseSlots.slot, time: sql<string>`to_char(${doseSlots.timeOfDay}, 'HH24:MI')` })
    .from(doseSlots)
    .where(and(eq(doseSlots.familyId, familyId), eq(doseSlots.healthProfileId, profileId)));
  const courses = await tx
    .select()
    .from(medicationCourses)
    .where(
      and(
        eq(medicationCourses.familyId, familyId),
        eq(medicationCourses.healthProfileId, profileId),
        lte(medicationCourses.startDate, today),
        or(isNull(medicationCourses.endDate), gte(medicationCourses.endDate, today)),
      ),
    )
    .orderBy(asc(medicationCourses.id));
  const assignedAccountIds = await listEffectiveRecipientIds(tx, familyId, profileId, masterKeys);
  return {
    profileId,
    consentConfirmed,
    assignedAccountIds,
    slotTimes: Object.fromEntries(slots.map((s) => [s.slot as DailySlot, s.time])),
    courses: courses.map((course) => {
      const open = (column: string, value: string | null) =>
        openNullableText(crypto, familyId, profileId, 'medication_courses', course.id, column, value);
      const quantity = open('quantity_per_dose', course.quantityPerDose);
      return {
        id: course.id,
        name: openText(crypto, familyId, profileId, 'medication_courses', course.id, 'name', course.name),
        strength: open('strength', course.strength),
        quantityPerDose: quantity === null ? null : canonicalizeNumericString(quantity),
        doseUnit: open('dose_unit', course.doseUnit),
        slots: course.slots,
        startDate: course.startDate,
        endDate: course.endDate,
      };
    }),
  };
}

function sealReminderMedications(
  crypto: FamilyEnvelopeCrypto,
  familyId: string,
  profileId: string,
  rowId: string,
  medications: unknown,
) {
  return crypto.sealJson(
    {
      familyId: familyId.toLowerCase(),
      ownerId: profileId.toLowerCase(),
      table: 'reminders',
      rowId: rowId.toLowerCase(),
      column: 'medications',
    },
    medications,
  );
}

async function applyActions(
  tx: FamilyScopedTx,
  familyId: string,
  profileId: string,
  today: string,
  actions: readonly TodayReminderReconcileAction[],
  crypto: FamilyEnvelopeCrypto,
): Promise<void> {
  for (const action of actions) {
    if (action.kind === 'delete') {
      await tx.delete(reminders).where(and(eq(reminders.familyId, familyId), eq(reminders.id, action.id)));
      continue;
    }
    if (action.kind === 'insert') {
      const id = newId();
      const sealed = sealReminderMedications(crypto, familyId, profileId, id, action.medications);
      await tx
        .insert(reminders)
        .values({
          id,
          familyId,
          healthProfileId: profileId,
          date: today,
          slot: action.slot,
          scheduledAt: action.scheduledAt,
          medications: sealed,
        })
        .onConflictDoNothing({ target: [reminders.healthProfileId, reminders.date, reminders.slot] });
      continue;
    }
    const sealed = sealReminderMedications(crypto, familyId, profileId, action.id, action.medications);
    await tx
      .update(reminders)
      .set(
        action.scheduledAt
          ? { medications: sealed, scheduledAt: action.scheduledAt }
          : { medications: sealed },
      )
      .where(and(eq(reminders.familyId, familyId), eq(reminders.id, action.id)));
  }
}

// SPEC-027/BR-037: chạy trong withFamilyScope, khóa FOR UPDATE các dòng reminders hôm nay để chống race với worker.
export async function reconcileProfileTodayReminders(
  tx: FamilyScopedTx,
  familyId: string,
  profileId: string,
  masterKeys: HealthMasterKeyRing,
  now: Date = new Date(),
): Promise<void> {
  const [profile] = await tx
    .select({ consentStatus: healthProfiles.consentStatus })
    .from(healthProfiles)
    .where(and(eq(healthProfiles.id, profileId), eq(healthProfiles.familyId, familyId)));
  if (!profile) return;
  const today = vietnamDayFormat.format(now);
  const existing = await loadExistingToday(tx, familyId, profileId, today);
  const consentConfirmed = profile.consentStatus === 'confirmed';
  if (!consentConfirmed && existing.length === 0) return;
  const crypto = await loadFamilyEnvelopeCrypto(tx, masterKeys, familyId);
  const [snapshot, familyAccounts] = await Promise.all([
    loadTodayProfileSnapshot(tx, familyId, profileId, today, consentConfirmed, crypto, masterKeys),
    listFamilyAccounts(tx, familyId),
  ]);
  const actions = planTodayReminderReconciliation(snapshot, familyAccounts, existing, today, now);
  if (actions.length === 0) return;
  await applyActions(tx, familyId, profileId, today, actions, crypto);
}

export async function reconcileFamilyTodayReminders(
  tx: FamilyScopedTx,
  familyId: string,
  profileIds: readonly string[],
  masterKeys: HealthMasterKeyRing,
  now: Date = new Date(),
): Promise<void> {
  for (const profileId of new Set(profileIds)) {
    await reconcileProfileTodayReminders(tx, familyId, profileId, masterKeys, now);
  }
}
