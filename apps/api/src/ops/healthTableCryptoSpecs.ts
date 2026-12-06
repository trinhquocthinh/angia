export const ENC1_TOKEN_RE = /^enc1\.([1-9][0-9]{0,4})\.([A-Za-z0-9_-]{38,})$/;
export const HMAC1_TOKEN_RE = /^hmac1\.[0-9a-f]{64}$/;

interface BlindIndexSpec {
  readonly sourceCols: readonly string[];
  readonly separator?: string;
  readonly targetCol: string;
}

export interface HealthTableCryptoSpec {
  readonly table: string;
  readonly ownerCol: string;
  readonly textCols: readonly string[];
  readonly numCols: readonly string[];
  readonly jsonCols: readonly string[];
  readonly blindIndex?: BlindIndexSpec;
}

export const HEALTH_TABLE_CRYPTO_SPECS: readonly HealthTableCryptoSpec[] = [
  {
    table: 'health_profiles',
    ownerCol: 'id',
    textCols: ['display_name', 'birth_year', 'consent_respondent_name'],
    numCols: ['height_cm', 'weight_kg'],
    jsonCols: [],
  },
  {
    table: 'consent_invitations',
    ownerCol: 'profile_id',
    textCols: ['respondent_name'],
    numCols: [],
    jsonCols: [],
  },
  {
    table: 'prescriptions',
    ownerCol: 'health_profile_id',
    textCols: ['facility', 'diagnosis'],
    numCols: [],
    jsonCols: [],
  },
  {
    table: 'prescription_items',
    ownerCol: 'prescription_id',
    textCols: ['name', 'strength', 'dose_unit', 'note', 'min_interval_text'],
    numCols: ['quantity_per_dose', 'total_quantity'],
    jsonCols: [],
    blindIndex: { sourceCols: ['name'], targetCol: 'name_normalized' },
  },
  {
    table: 'medication_courses',
    ownerCol: 'health_profile_id',
    textCols: ['name', 'strength', 'dose_unit', 'user_interval_text'],
    numCols: ['quantity_per_dose'],
    jsonCols: [],
    blindIndex: { sourceCols: ['name'], targetCol: 'name_normalized' },
  },
  {
    table: 'reminders',
    ownerCol: 'health_profile_id',
    textCols: [],
    numCols: [],
    jsonCols: ['medications'],
  },
  {
    table: 'dose_confirmations',
    ownerCol: 'health_profile_id',
    textCols: ['confirmed_by_name'],
    numCols: [],
    jsonCols: [],
  },
  {
    table: 'as_needed_doses',
    ownerCol: 'health_profile_id',
    textCols: ['unit'],
    numCols: ['quantity'],
    jsonCols: [],
  },
  {
    table: 'adherence_periods',
    ownerCol: 'health_profile_id',
    textCols: ['medication_name'],
    numCols: [],
    jsonCols: [],
    blindIndex: { sourceCols: ['medication_name'], targetCol: 'medication_name_normalized' },
  },
  {
    table: 'lab_results',
    ownerCol: 'health_profile_id',
    textCols: ['test_name', 'value', 'unit', 'reference_range', 'facility'],
    numCols: [],
    jsonCols: [],
    blindIndex: { sourceCols: ['test_name'], targetCol: 'test_name_normalized' },
  },
  {
    table: 'measurements',
    ownerCol: 'health_profile_id',
    textCols: ['measured_time', 'glucose_unit'],
    numCols: ['systolic', 'diastolic', 'pulse', 'glucose_value'],
    jsonCols: [],
  },
  {
    table: 'temperature_readings',
    ownerCol: 'health_profile_id',
    textCols: [],
    numCols: ['celsius'],
    jsonCols: [],
  },
  {
    table: 'pain_issues',
    ownerCol: 'health_profile_id',
    textCols: ['region', 'side', 'title'],
    numCols: [],
    jsonCols: [],
    blindIndex: { sourceCols: ['region', 'side'], separator: ':', targetCol: 'location_hmac' },
  },
  {
    table: 'pain_entries',
    ownerCol: 'health_profile_id',
    textCols: ['note'],
    numCols: ['level'],
    jsonCols: [],
  },
  {
    table: 'exercise_notes',
    ownerCol: 'health_profile_id',
    textCols: ['name', 'prescriber', 'note'],
    numCols: [],
    jsonCols: [],
  },
  {
    table: 'extractions',
    ownerCol: 'source_document_id',
    textCols: [],
    numCols: [],
    jsonCols: ['payload'],
  },
];
