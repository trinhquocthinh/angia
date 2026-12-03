import type { FamilyEnvelopeCrypto } from '@angia/crypto';
import { sealNullableNumeric, sealNullableText, sealText } from '@src/shared/crypto/clinicalCryptoHelpers.js';
import { newId } from '@src/shared/db/schema/newId.js';
import { prescriptionItems, prescriptions } from '@src/shared/db/schema/index.js';
import type { FamilyScopedTx } from '@src/shared/db/withFamilyScope.js';
import type { NewPrescription, Prescription } from '../domain/Prescription.js';
import { toPrescription } from './prescriptionRows.js';

type NewPrescriptionItem = NewPrescription['items'][number];

function buildSealedItemRow(
  crypto: FamilyEnvelopeCrypto,
  familyId: string,
  prescriptionId: string,
  item: NewPrescriptionItem,
  position: number,
) {
  const id = newId();
  const t = 'prescription_items';
  return {
    ...item,
    id,
    familyId,
    prescriptionId,
    position,
    name: sealText(crypto, familyId, prescriptionId, t, id, 'name', item.name),
    nameNormalized: crypto.blindIndex(t, 'name_normalized', item.name),
    strength: sealNullableText(crypto, familyId, prescriptionId, t, id, 'strength', item.strength),
    quantityPerDose: sealNullableNumeric(
      crypto,
      familyId,
      prescriptionId,
      t,
      id,
      'quantity_per_dose',
      item.quantityPerDose,
    ),
    doseUnit: sealNullableText(crypto, familyId, prescriptionId, t, id, 'dose_unit', item.doseUnit),
    note: sealNullableText(crypto, familyId, prescriptionId, t, id, 'note', item.note),
    totalQuantity: sealNullableNumeric(
      crypto,
      familyId,
      prescriptionId,
      t,
      id,
      'total_quantity',
      item.totalQuantity,
    ),
    minIntervalText: sealNullableText(
      crypto,
      familyId,
      prescriptionId,
      t,
      id,
      'min_interval_text',
      item.minIntervalText,
    ),
  };
}

// Đơn + dòng thuốc trong cùng transaction của lệnh duyệt; `position` giữ thứ tự dòng trên đơn.
export async function insertPrescription(
  tx: FamilyScopedTx,
  familyId: string,
  input: NewPrescription,
  crypto: FamilyEnvelopeCrypto,
): Promise<Prescription> {
  const { items, ...header } = input;
  const id = newId();
  const [row] = await tx
    .insert(prescriptions)
    .values({
      ...header,
      id,
      familyId,
      facility: sealNullableText(
        crypto,
        familyId,
        header.healthProfileId,
        'prescriptions',
        id,
        'facility',
        header.facility,
      ),
      diagnosis: sealNullableText(
        crypto,
        familyId,
        header.healthProfileId,
        'prescriptions',
        id,
        'diagnosis',
        header.diagnosis,
      ),
    })
    .returning();
  if (!row) throw new Error('Không tạo được đơn thuốc');
  const itemRows = await tx
    .insert(prescriptionItems)
    .values(items.map((item, position) => buildSealedItemRow(crypto, familyId, row.id, item, position)))
    .returning();
  return toPrescription(crypto, familyId, row, itemRows);
}
