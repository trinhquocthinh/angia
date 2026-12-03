import type { FamilyEnvelopeCrypto } from '@angia/crypto';
import type { prescriptionItems, prescriptions } from '@src/shared/db/schema/index.js';
import { openNullableNumeric, openNullableText, openText } from '@src/shared/crypto/clinicalCryptoHelpers.js';
import type { DoseSlot, Prescription } from '../domain/Prescription.js';

type PrescriptionItem = Prescription['items'][number];

type PrescriptionRow = typeof prescriptions.$inferSelect;
type PrescriptionItemRow = typeof prescriptionItems.$inferSelect;

function openPrescriptionItem(
  crypto: FamilyEnvelopeCrypto,
  familyId: string,
  prescriptionId: string,
  item: PrescriptionItemRow,
): PrescriptionItem {
  const t = 'prescription_items';
  return {
    id: item.id,
    name: openText(crypto, familyId, prescriptionId, t, item.id, 'name', item.name),
    strength: openNullableText(crypto, familyId, prescriptionId, t, item.id, 'strength', item.strength),
    quantityPerDose: openNullableNumeric(
      crypto,
      familyId,
      prescriptionId,
      t,
      item.id,
      'quantity_per_dose',
      item.quantityPerDose,
    ),
    externalUse: item.externalUse,
    doseUnit: openNullableText(crypto, familyId, prescriptionId, t, item.id, 'dose_unit', item.doseUnit),
    slots: item.slots as DoseSlot[],
    durationDays: item.durationDays,
    longTerm: item.longTerm,
    note: openNullableText(crypto, familyId, prescriptionId, t, item.id, 'note', item.note),
    totalQuantity: openNullableNumeric(
      crypto,
      familyId,
      prescriptionId,
      t,
      item.id,
      'total_quantity',
      item.totalQuantity,
    ),
    minIntervalText: openNullableText(
      crypto,
      familyId,
      prescriptionId,
      t,
      item.id,
      'min_interval_text',
      item.minIntervalText,
    ),
  };
}

// Dòng thuốc sắp theo `position` như thứ tự trên đơn.
export function toPrescription(
  crypto: FamilyEnvelopeCrypto,
  familyId: string,
  row: PrescriptionRow,
  itemRows: PrescriptionItemRow[],
): Prescription {
  const ownerId = row.healthProfileId;
  return {
    id: row.id,
    healthProfileId: row.healthProfileId,
    sourceDocumentId: row.sourceDocumentId,
    issuedDate: row.issuedDate,
    revisitDate: row.revisitDate,
    facility: openNullableText(crypto, familyId, ownerId, 'prescriptions', row.id, 'facility', row.facility),
    diagnosis: openNullableText(
      crypto,
      familyId,
      ownerId,
      'prescriptions',
      row.id,
      'diagnosis',
      row.diagnosis,
    ),
    manualWithoutSource: row.manualWithoutSource,
    createdAt: row.createdAt,
    items: [...itemRows]
      .sort((a, b) => a.position - b.position)
      .map((item) => openPrescriptionItem(crypto, familyId, row.id, item)),
  };
}
