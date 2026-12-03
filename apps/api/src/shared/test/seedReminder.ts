import { randomUUID } from 'node:crypto';
import type pg from 'pg';
import { TEST_HEALTH_MASTER_KEYS } from './createProfileTestDataExportDependencies.js';
import { loadTestFamilyCrypto } from './seedFamilyCryptoHelpers.js';

export const SEEDED_MEDICATIONS = [
  { courseId: randomUUID(), name: 'Canxi', strength: '500 mg', quantityPerDose: '1', doseUnit: 'viên' },
  { courseId: randomUUID(), name: 'Vitamin D', strength: null, quantityPerDose: null, doseUnit: null },
];

// Lời nhắc buổi sáng 2026-10-23 (07:00 giờ Việt Nam) chèn bằng role owner, như job generate-reminders ghi;
// kèm chỉ định người nhận nếu truyền recipientAccountId.
export async function seedReminder(
  owner: pg.Client,
  familyId: string,
  profileId: string,
  recipientAccountId?: string,
  date = '2026-10-23',
): Promise<string> {
  const id = randomUUID();
  const crypto = await loadTestFamilyCrypto(owner, familyId, TEST_HEALTH_MASTER_KEYS);
  const sealedMedications = crypto.sealJson(
    { familyId, ownerId: profileId, table: 'reminders', rowId: id, column: 'medications' },
    SEEDED_MEDICATIONS,
  );
  await owner.query(
    `INSERT INTO reminders(id,family_id,health_profile_id,date,slot,scheduled_at,medications)
     VALUES ($1,$2,$3,$4,'morning','2026-10-23T00:00:00.000Z',$5)`,
    [id, familyId, profileId, date, sealedMedications],
  );
  if (recipientAccountId)
    await owner.query(
      'INSERT INTO reminder_recipients(health_profile_id,family_id,account_id) VALUES ($1,$2,$3)',
      [profileId, familyId, recipientAccountId],
    );
  return id;
}
