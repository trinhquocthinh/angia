import { normalizeV1, type FamilyEnvelopeCrypto } from '@angia/crypto';
import { openWorkerNullableNumber, openWorkerNullableText } from '@src/shared/crypto/workerClinicalCrypto.js';

interface ExportTableCipherSpec {
  readonly ownerCol?: string;
  readonly textCols?: readonly string[];
  readonly numCols?: readonly string[];
  readonly normalized?: readonly [sourceCol: string, targetCol: string];
  readonly dropCols?: readonly string[];
  readonly jsonCols?: readonly string[];
}

const TABLE_SPECS: Readonly<Record<string, ExportTableCipherSpec>> = {
  consent_invitations: { textCols: ['respondent_name'] },
  medication_courses: {
    textCols: ['name', 'strength', 'dose_unit', 'user_interval_text'],
    numCols: ['quantity_per_dose'],
    normalized: ['name', 'name_normalized'],
  },
  prescriptions: { textCols: ['facility', 'diagnosis'] },
  prescription_items: {
    ownerCol: 'prescription_id',
    textCols: ['name', 'strength', 'dose_unit', 'note', 'min_interval_text'],
    numCols: ['quantity_per_dose', 'total_quantity'],
    normalized: ['name', 'name_normalized'],
  },
  reminders: { jsonCols: ['medications'] },
  dose_confirmations: { textCols: ['confirmed_by_name'] },
  as_needed_doses: { textCols: ['unit'], numCols: ['quantity'] },
  adherence_periods: {
    textCols: ['medication_name'],
    normalized: ['medication_name', 'medication_name_normalized'],
  },
  measurements: {
    textCols: ['measured_time', 'glucose_unit'],
    numCols: ['systolic', 'diastolic', 'pulse', 'glucose_value'],
  },
  lab_results: {
    textCols: ['test_name', 'value', 'unit', 'reference_range', 'facility'],
    normalized: ['test_name', 'test_name_normalized'],
  },
  temperature_readings: { numCols: ['celsius'] },
  pain_issues: { textCols: ['region', 'side', 'title'], dropCols: ['location_hmac'] },
  pain_entries: { textCols: ['note'], numCols: ['level'] },
  exercise_notes: { textCols: ['name', 'prescriber', 'note'] },
};

export function decryptExportProfileRow(
  crypto: FamilyEnvelopeCrypto,
  row: Record<string, unknown>,
): Record<string, unknown> {
  const familyId = String(row.family_id);
  const profileId = String(row.id);
  return {
    ...row,
    display_name: openWorkerNullableText(
      crypto,
      familyId,
      profileId,
      'health_profiles',
      profileId,
      'display_name',
      row.display_name as string | null,
    ),
    birth_year: openWorkerNullableNumber(
      crypto,
      familyId,
      profileId,
      'health_profiles',
      profileId,
      'birth_year',
      row.birth_year as string | null,
    ),
    consent_respondent_name: openWorkerNullableText(
      crypto,
      familyId,
      profileId,
      'health_profiles',
      profileId,
      'consent_respondent_name',
      row.consent_respondent_name as string | null,
    ),
  };
}

export function decryptExportTableRow(
  crypto: FamilyEnvelopeCrypto,
  familyId: string,
  profileId: string,
  table: string,
  row: Record<string, unknown>,
): Record<string, unknown> {
  const spec = TABLE_SPECS[table];
  if (!spec) return row;
  const rowId = String(row.id);
  const ownerId = spec.ownerCol ? String(row[spec.ownerCol]) : profileId;
  const out: Record<string, unknown> = { ...row };
  for (const col of spec.textCols ?? []) {
    out[col] = openWorkerNullableText(
      crypto,
      familyId,
      ownerId,
      table,
      rowId,
      col,
      row[col] as string | null,
    );
  }
  for (const col of spec.numCols ?? []) {
    out[col] = openWorkerNullableNumber(
      crypto,
      familyId,
      ownerId,
      table,
      rowId,
      col,
      row[col] as string | null,
    );
  }
  for (const col of spec.jsonCols ?? []) {
    out[col] = crypto.openJson(
      {
        familyId: familyId.toLowerCase(),
        ownerId: ownerId.toLowerCase(),
        table,
        rowId: rowId.toLowerCase(),
        column: col,
      },
      row[col] as string,
    );
  }
  if (spec.normalized) {
    const [sourceCol, targetCol] = spec.normalized;
    out[targetCol] = normalizeV1(String(out[sourceCol] ?? ''));
  }
  for (const col of spec.dropCols ?? []) delete out[col];
  return out;
}
