import type { ColumnEncryptionClass, TableEncryptionSpec } from './schemaEncryptionInventory.js';

interface HealthTableOpts {
  readonly enc1?: readonly string[];
  readonly hmac1?: readonly string[];
  readonly plain?: readonly string[];
  readonly dedicated?: readonly string[];
}

function healthSpec(ownerColumn: string, opts: HealthTableOpts): TableEncryptionSpec {
  const columns: Record<string, ColumnEncryptionClass> = {};
  for (const col of opts.enc1 ?? []) columns[col] = 'enc1';
  for (const col of opts.hmac1 ?? []) columns[col] = 'hmac1';
  for (const col of opts.plain ?? []) columns[col] = 'plaintext_metadata';
  for (const col of opts.dedicated ?? []) columns[col] = 'dedicated_crypto';
  return { ownerColumn, columns };
}

// 15 bảng dữ liệu sức khỏe/đồng thuận + extractions + source_documents (Tech Spec §11.2).
export const HEALTH_SCHEMA_ENCRYPTION: Readonly<Record<string, TableEncryptionSpec>> = {
  adherence_periods: healthSpec('health_profile_id', {
    enc1: ['medication_name'],
    hmac1: ['medication_name_normalized'],
    plain: ['status'],
  }),
  as_needed_doses: healthSpec('health_profile_id', { enc1: ['quantity', 'unit'] }),
  consent_invitations: healthSpec('profile_id', {
    enc1: ['respondent_name'],
    dedicated: ['token_hash'],
    plain: ['decision', 'basis'],
  }),
  dose_confirmations: healthSpec('health_profile_id', { enc1: ['confirmed_by_name'], plain: ['slot'] }),
  exercise_notes: healthSpec('health_profile_id', {
    enc1: ['name', 'prescriber', 'note'],
    plain: ['source'],
  }),
  extractions: healthSpec('source_document_id', { enc1: ['payload'], plain: ['provider', 'model'] }),
  health_profiles: healthSpec('id', {
    enc1: ['display_name', 'birth_year', 'consent_respondent_name', 'height_cm', 'weight_kg'],
    plain: ['consent_basis', 'consent_status', 'consent_source'],
  }),
  lab_results: healthSpec('health_profile_id', {
    enc1: ['test_name', 'value', 'unit', 'reference_range', 'facility'],
    hmac1: ['test_name_normalized'],
  }),
  measurements: healthSpec('health_profile_id', {
    enc1: ['measured_time', 'systolic', 'diastolic', 'pulse', 'glucose_value', 'glucose_unit'],
    plain: ['kind'],
  }),
  medication_courses: healthSpec('health_profile_id', {
    enc1: ['name', 'strength', 'quantity_per_dose', 'dose_unit', 'user_interval_text'],
    hmac1: ['name_normalized'],
    plain: ['source', 'slots', 'status'],
  }),
  pain_entries: healthSpec('health_profile_id', { enc1: ['level', 'note'] }),
  pain_issues: healthSpec('health_profile_id', {
    enc1: ['region', 'side', 'title'],
    hmac1: ['location_hmac'],
    plain: ['status'],
  }),
  prescription_items: healthSpec('prescription_id', {
    enc1: [
      'name',
      'strength',
      'quantity_per_dose',
      'dose_unit',
      'note',
      'total_quantity',
      'min_interval_text',
    ],
    hmac1: ['name_normalized'],
    plain: ['slots'],
  }),
  prescriptions: healthSpec('health_profile_id', { enc1: ['facility', 'diagnosis'] }),
  reminders: healthSpec('health_profile_id', { enc1: ['medications'], plain: ['slot'] }),
  source_documents: healthSpec('health_profile_id', {
    hmac1: ['image_sha256'],
    plain: ['type', 'status', 'image_key', 'mime_type'],
  }),
  temperature_readings: healthSpec('health_profile_id', { enc1: ['celsius'] }),
};
