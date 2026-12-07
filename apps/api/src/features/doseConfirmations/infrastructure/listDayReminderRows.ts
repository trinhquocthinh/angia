import type { HealthMasterKeyRing } from '@angia/crypto';
import { loadFamilyEnvelopeCrypto } from '@src/shared/crypto/loadFamilyEnvelopeCrypto.js';
import { and, asc, between, eq, sql } from 'drizzle-orm';
import { reminders } from '@src/shared/db/schema/index.js';
import type { FamilyScopedTx } from '@src/shared/db/withFamilyScope.js';
import type { StoredDayReminder } from '../application/ports.js';
import { listDoseConfirmations } from './listDoseConfirmations.js';

// Mặc định một ngày; SPEC-089 truyền `to` để đọc cả khoảng trong một truy vấn.
// `date` ép sang text trong SQL để không lệch ngày theo múi giờ của tiến trình.
export async function listDayReminderRows(
  tx: FamilyScopedTx,
  familyId: string,
  profileId: string,
  date: string,
  masterKeys: HealthMasterKeyRing,
  to = date,
): Promise<StoredDayReminder[]> {
  const rows = await tx
    .select({
      id: reminders.id,
      date: sql<string>`${reminders.date}::text`,
      slot: reminders.slot,
      scheduledAt: reminders.scheduledAt,
      medications: reminders.medications,
    })
    .from(reminders)
    .where(
      and(
        eq(reminders.familyId, familyId),
        eq(reminders.healthProfileId, profileId),
        between(reminders.date, date, to),
      ),
    )
    .orderBy(asc(reminders.scheduledAt));
  const crypto = await loadFamilyEnvelopeCrypto(tx, masterKeys, familyId);
  const confirmations = await listDoseConfirmations(tx, familyId, profileId, date, crypto, to);
  return rows.map((row) => ({
    ...row,
    scheduledAt: row.scheduledAt.toISOString(),
    medications: crypto.openJson<StoredDayReminder['medications']>(
      {
        familyId: familyId.toLowerCase(),
        ownerId: profileId.toLowerCase(),
        table: 'reminders',
        rowId: row.id.toLowerCase(),
        column: 'medications',
      },
      row.medications as string,
    ),
    confirmation: confirmations.find((c) => c.date === row.date && c.slot === row.slot) ?? null,
  }));
}
