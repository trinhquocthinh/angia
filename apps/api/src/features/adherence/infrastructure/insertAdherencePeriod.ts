import type { FamilyEnvelopeCrypto } from '@angia/crypto';
import { sealText } from '@src/shared/crypto/clinicalCryptoHelpers.js';
import { adherencePeriods } from '@src/shared/db/schema/index.js';
import { newId } from '@src/shared/db/schema/newId.js';
import type { FamilyScopedTx } from '@src/shared/db/withFamilyScope.js';
import type { AdherencePeriod, NewAdherencePeriod } from '../domain/AdherencePeriod.js';
import { adherencePeriodColumns, openAdherencePeriod } from './adherencePeriodColumns.js';

export async function insertAdherencePeriod(
  tx: FamilyScopedTx,
  familyId: string,
  input: NewAdherencePeriod,
  crypto: FamilyEnvelopeCrypto,
): Promise<AdherencePeriod> {
  const id = newId();
  const t = 'adherence_periods';
  const [row] = await tx
    .insert(adherencePeriods)
    .values({
      ...input,
      id,
      familyId,
      medicationName: sealText(
        crypto,
        familyId,
        input.healthProfileId,
        t,
        id,
        'medication_name',
        input.medicationName,
      ),
      medicationNameNormalized: crypto.blindIndex(t, 'medication_name_normalized', input.medicationName),
    })
    .returning(adherencePeriodColumns);
  if (!row) throw new Error('Không ghi được giai đoạn dùng thực tế');
  return openAdherencePeriod(crypto, familyId, row);
}
