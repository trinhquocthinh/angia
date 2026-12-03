import type { FamilyEnvelopeCrypto } from '@angia/crypto';
import { normalizeName } from '@src/features/prescriptions/domain/normalizeName.js';
import { openText } from '@src/shared/crypto/clinicalCryptoHelpers.js';
import { adherencePeriods } from '@src/shared/db/schema/index.js';
import type { AdherencePeriod } from '../domain/AdherencePeriod.js';

// Cột ánh xạ trực tiếp sang AdherencePeriod; không đọc family_id/recorded_by ra tầng trên.
export const adherencePeriodColumns = {
  id: adherencePeriods.id,
  healthProfileId: adherencePeriods.healthProfileId,
  medicationName: adherencePeriods.medicationName,
  medicationNameNormalized: adherencePeriods.medicationNameNormalized,
  status: adherencePeriods.status,
  fromDate: adherencePeriods.fromDate,
  toDate: adherencePeriods.toDate,
};

export function openAdherencePeriod(
  crypto: FamilyEnvelopeCrypto,
  familyId: string,
  row: AdherencePeriod,
): AdherencePeriod {
  const medicationName = openText(
    crypto,
    familyId,
    row.healthProfileId,
    'adherence_periods',
    row.id,
    'medication_name',
    row.medicationName,
  );
  return {
    ...row,
    medicationName,
    medicationNameNormalized: normalizeName(medicationName),
  };
}
