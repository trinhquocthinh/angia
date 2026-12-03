import type { FamilyEnvelopeCrypto } from '@angia/crypto';
import { sealNullableNumeric, sealNullableText } from '@src/shared/crypto/clinicalCryptoHelpers.js';
import { asNeededDoses } from '@src/shared/db/schema/index.js';
import { newId } from '@src/shared/db/schema/newId.js';
import type { FamilyScopedTx } from '@src/shared/db/withFamilyScope.js';
import type { AsNeededDose, NewAsNeededDose } from '../domain/AsNeededDose.js';
import { asNeededDoseColumns, toAsNeededDose } from './asNeededDoseColumns.js';

export async function insertAsNeededDose(
  tx: FamilyScopedTx,
  familyId: string,
  input: NewAsNeededDose,
  crypto: FamilyEnvelopeCrypto,
): Promise<AsNeededDose> {
  const id = newId();
  const t = 'as_needed_doses';
  const [row] = await tx
    .insert(asNeededDoses)
    .values({
      id,
      familyId,
      healthProfileId: input.healthProfileId,
      medicationCourseId: input.courseId,
      givenAt: input.givenAt,
      quantity: sealNullableNumeric(
        crypto,
        familyId,
        input.healthProfileId,
        t,
        id,
        'quantity',
        input.quantity,
      ),
      unit: sealNullableText(crypto, familyId, input.healthProfileId, t, id, 'unit', input.unit),
      recordedByAccountId: input.recordedBy,
    })
    .returning(asNeededDoseColumns);
  if (!row) throw new Error('Không ghi được liều "Khi cần"');
  return toAsNeededDose(row, crypto, familyId, input.healthProfileId);
}
