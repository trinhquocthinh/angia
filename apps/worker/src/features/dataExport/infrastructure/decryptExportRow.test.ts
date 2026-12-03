import { randomUUID } from 'node:crypto';
import { createFamilyEnvelopeCrypto, deriveFamilySubkeys, generateFamilyDek } from '@angia/crypto';
import { expect, it } from 'vitest';
import { decryptExportProfileRow, decryptExportTableRow } from './decryptExportRow.js';

function makeCrypto(familyId: string) {
  return createFamilyEnvelopeCrypto(familyId, [deriveFamilySubkeys(generateFamilyDek(), familyId, 1)]);
}

function seal(
  crypto: ReturnType<typeof makeCrypto>,
  familyId: string,
  ownerId: string,
  table: string,
  rowId: string,
  column: string,
  value: string,
) {
  return crypto.sealColumn({ familyId, ownerId, table, rowId, column }, value);
}

it('TC-949 & TC-958: giải mã health_profiles và 14 bảng gia đình, chuẩn hóa *_normalized và chặn tráo owner_id', () => {
  const familyId = randomUUID();
  const profileId = randomUUID();
  const otherProfileId = randomUUID();
  const rxId = randomUUID();
  const crypto = makeCrypto(familyId);

  const profileRow = decryptExportProfileRow(crypto, {
    id: profileId,
    family_id: familyId,
    display_name: seal(crypto, familyId, profileId, 'health_profiles', profileId, 'display_name', 'Bà Lan'),
    birth_year: seal(crypto, familyId, profileId, 'health_profiles', profileId, 'birth_year', '1955'),
    consent_respondent_name: seal(
      crypto,
      familyId,
      profileId,
      'health_profiles',
      profileId,
      'consent_respondent_name',
      'Cô Hoa',
    ),
  });
  expect(profileRow).toMatchObject({
    display_name: 'Bà Lan',
    birth_year: 1955,
    consent_respondent_name: 'Cô Hoa',
  });

  const itemId = randomUUID();
  const itemRow = decryptExportTableRow(crypto, familyId, profileId, 'prescription_items', {
    id: itemId,
    prescription_id: rxId,
    name: seal(crypto, familyId, rxId, 'prescription_items', itemId, 'name', 'Amlodipin ５mg'),
    name_normalized: crypto.blindIndex('prescription_items', 'name_normalized', 'Amlodipin 5mg'),
    strength: seal(crypto, familyId, rxId, 'prescription_items', itemId, 'strength', '5mg'),
    quantity_per_dose: seal(crypto, familyId, rxId, 'prescription_items', itemId, 'quantity_per_dose', '1'),
    dose_unit: seal(crypto, familyId, rxId, 'prescription_items', itemId, 'dose_unit', 'viên'),
    note: null,
    total_quantity: seal(crypto, familyId, rxId, 'prescription_items', itemId, 'total_quantity', '30'),
    min_interval_text: null,
  });
  expect(itemRow).toMatchObject({
    name: 'Amlodipin ５mg',
    name_normalized: 'amlodipin 5mg',
    strength: '5mg',
    quantity_per_dose: 1,
    total_quantity: 30,
  });

  const labId = randomUUID();
  const labRow = decryptExportTableRow(crypto, familyId, profileId, 'lab_results', {
    id: labId,
    health_profile_id: profileId,
    test_name: seal(crypto, familyId, profileId, 'lab_results', labId, 'test_name', 'Đường Huyết'),
    test_name_normalized: crypto.blindIndex('lab_results', 'test_name_normalized', 'Đường Huyết'),
    value: seal(crypto, familyId, profileId, 'lab_results', labId, 'value', '6.4'),
    unit: seal(crypto, familyId, profileId, 'lab_results', labId, 'unit', 'mmol/L'),
    reference_range: null,
    facility: seal(crypto, familyId, profileId, 'lab_results', labId, 'facility', 'BV Đại học Y'),
  });
  expect(labRow).toMatchObject({
    test_name: 'Đường Huyết',
    test_name_normalized: 'duong huyet',
    value: '6.4',
    unit: 'mmol/L',
    facility: 'BV Đại học Y',
  });

  const reminderId = randomUUID();
  const remRow = decryptExportTableRow(crypto, familyId, profileId, 'reminders', {
    id: reminderId,
    health_profile_id: profileId,
    medications: crypto.sealJson(
      { familyId, ownerId: profileId, table: 'reminders', rowId: reminderId, column: 'medications' },
      [{ name: 'Amlodipin', dose: '1 viên' }],
    ),
  });
  expect(remRow.medications).toEqual([{ name: 'Amlodipin', dose: '1 viên' }]);

  const tempId = randomUUID();
  expect(
    decryptExportTableRow(crypto, familyId, profileId, 'temperature_readings', {
      id: tempId,
      celsius: seal(crypto, familyId, profileId, 'temperature_readings', tempId, 'celsius', '38.5'),
    }).celsius,
  ).toBe(38.5);

  const painId = randomUUID();
  const painRow = decryptExportTableRow(crypto, familyId, profileId, 'pain_issues', {
    id: painId,
    region: seal(crypto, familyId, profileId, 'pain_issues', painId, 'region', 'knee'),
    side: seal(crypto, familyId, profileId, 'pain_issues', painId, 'side', 'left'),
    title: seal(crypto, familyId, profileId, 'pain_issues', painId, 'title', 'Đau gối trái'),
    location_hmac: crypto.blindIndex('pain_issues', 'location_hmac', 'knee:left'),
  });
  expect(painRow).toMatchObject({ region: 'knee', side: 'left', title: 'Đau gối trái' });

  // TC-958: giải mã nhầm profileId (owner_id trong AAD) phải thất bại.
  expect(() =>
    decryptExportTableRow(crypto, familyId, otherProfileId, 'temperature_readings', {
      id: tempId,
      celsius: seal(crypto, familyId, profileId, 'temperature_readings', tempId, 'celsius', '38.5'),
    }),
  ).toThrow();
});
