import type { FamilyEnvelopeCrypto } from '@angia/crypto';
import { openText } from '@src/shared/crypto/clinicalCryptoHelpers.js';
import { and, between, eq, sql } from 'drizzle-orm';
import { doseConfirmations } from '@src/shared/db/schema/index.js';
import type { FamilyScopedTx } from '@src/shared/db/withFamilyScope.js';
import type { StoredDoseConfirmation } from '../application/ports.js';

// Xác nhận của một ngày hoặc khoảng ngày; RLS giới hạn theo gia đình và phạm vi tự xem.
export async function listDoseConfirmations(
  tx: FamilyScopedTx,
  familyId: string,
  profileId: string,
  date: string,
  crypto: FamilyEnvelopeCrypto,
  to = date,
): Promise<StoredDoseConfirmation[]> {
  const rows = await tx
    .select({
      id: doseConfirmations.id,
      profileId: doseConfirmations.healthProfileId,
      date: sql<string>`${doseConfirmations.date}::text`,
      slot: doseConfirmations.slot,
      accountId: doseConfirmations.confirmedByAccountId,
      displayName: doseConfirmations.confirmedByName,
      confirmedAt: doseConfirmations.confirmedAt,
    })
    .from(doseConfirmations)
    .where(and(eq(doseConfirmations.healthProfileId, profileId), between(doseConfirmations.date, date, to)));
  return rows.map(({ id, accountId, displayName, confirmedAt, ...row }) => ({
    ...row,
    confirmedBy: {
      accountId,
      displayName: openText(
        crypto,
        familyId,
        profileId,
        'dose_confirmations',
        id,
        'confirmed_by_name',
        displayName,
      ),
    },
    confirmedAt: confirmedAt.toISOString(),
  }));
}
