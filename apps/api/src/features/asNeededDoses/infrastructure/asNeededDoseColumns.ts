import type { FamilyEnvelopeCrypto } from '@angia/crypto';
import { openNullableNumeric, openNullableText } from '@src/shared/crypto/clinicalCryptoHelpers.js';
import { asNeededDoses } from '@src/shared/db/schema/index.js';
import type { AsNeededDose } from '../domain/AsNeededDose.js';

export const asNeededDoseColumns = {
  id: asNeededDoses.id,
  courseId: asNeededDoses.medicationCourseId,
  givenAt: asNeededDoses.givenAt,
  quantity: asNeededDoses.quantity,
  unit: asNeededDoses.unit,
  recordedBy: asNeededDoses.recordedByAccountId,
  recordedAt: asNeededDoses.createdAt,
};

export const toAsNeededDose = (
  row: Omit<AsNeededDose, 'quantity'> & { quantity: string | null },
  crypto: FamilyEnvelopeCrypto,
  familyId: string,
  profileId: string,
): AsNeededDose => ({
  ...row,
  quantity: openNullableNumeric(
    crypto,
    familyId,
    profileId,
    'as_needed_doses',
    row.id,
    'quantity',
    row.quantity,
  ),
  unit: openNullableText(crypto, familyId, profileId, 'as_needed_doses', row.id, 'unit', row.unit),
});
