import type { ProfileRequest } from './ports';

const INTEGER = /^\d+$/;
const DECIMAL = /^\d+([.,]\d+)?$/;

// BR-021: khoảng kiểm tra gõ nhầm, không phải ngưỡng lâm sàng (đồng bộ plausibilityLimits ở API).
const BP_LIMITS = {
  systolic: { min: 60, max: 260 },
  diastolic: { min: 30, max: 160 },
  pulse: { min: 30, max: 220 },
} as const;

const GLUCOSE_LIMITS = {
  'mmol/L': { min: 1, max: 35 },
  'mg/dL': { min: 18, max: 630 },
} as const;

export type GlucoseUnitChoice = '' | 'mmol/L' | 'mg/dL';

export type InitialMeasurementInput = {
  systolic: string;
  diastolic: string;
  pulse: string;
  glucoseValue: string;
  glucoseUnit: GlucoseUnitChoice;
};

export type InitialMeasurementErrors = {
  systolic?: string;
  diastolic?: string;
  pulse?: string;
  glucoseValue?: string;
  glucoseUnit?: string;
};

type InitialMeasurementBody = NonNullable<ProfileRequest['initialMeasurement']>;

function parsePositiveInt(raw: string): number | null {
  const text = raw.trim();
  if (!INTEGER.test(text)) return null;
  const value = Number(text);
  return value > 0 ? value : null;
}

function parseBloodPressure(
  input: InitialMeasurementInput,
  errors: InitialMeasurementErrors,
): InitialMeasurementBody['bloodPressure'] | undefined {
  const hasAny = Boolean(input.systolic.trim() || input.diastolic.trim() || input.pulse.trim());
  if (!hasAny) return undefined;
  const systolic = parsePositiveInt(input.systolic);
  const diastolic = parsePositiveInt(input.diastolic);
  if (!input.systolic.trim()) errors.systolic = 'Nhập số tâm thu.';
  else if (systolic === null) errors.systolic = 'Nhập số nguyên dương.';
  if (!input.diastolic.trim()) errors.diastolic = 'Nhập số tâm trương.';
  else if (diastolic === null) errors.diastolic = 'Nhập số nguyên dương.';
  if (systolic !== null && diastolic !== null && systolic <= diastolic) {
    errors.systolic = 'Tâm thu phải lớn hơn tâm trương.';
  }
  const pulseRaw = input.pulse.trim();
  const pulse = pulseRaw ? parsePositiveInt(pulseRaw) : null;
  if (pulseRaw && pulse === null) errors.pulse = 'Nhập số nguyên dương.';
  if (errors.systolic || errors.diastolic || errors.pulse || systolic === null || diastolic === null) {
    return undefined;
  }
  return { systolic, diastolic, ...(pulse !== null ? { pulse } : {}) };
}

function parseBloodGlucose(
  input: InitialMeasurementInput,
  errors: InitialMeasurementErrors,
): InitialMeasurementBody['bloodGlucose'] | undefined {
  const text = input.glucoseValue.trim();
  if (!text) return undefined;
  if (!DECIMAL.test(text)) {
    errors.glucoseValue = 'Nhập số hợp lệ, ví dụ 5,8 hoặc 108.';
  }
  const value = Number(text.replace(',', '.'));
  if (!errors.glucoseValue && (!Number.isFinite(value) || value <= 0)) {
    errors.glucoseValue = 'Nhập số lớn hơn 0.';
  }
  if (input.glucoseUnit !== 'mmol/L' && input.glucoseUnit !== 'mg/dL') {
    errors.glucoseUnit = 'Chọn đơn vị mmol/L hoặc mg/dL.';
  }
  if (errors.glucoseValue || errors.glucoseUnit) return undefined;
  return { value, unit: input.glucoseUnit as 'mmol/L' | 'mg/dL' };
}

export function readInitialMeasurementDraft(
  input: InitialMeasurementInput,
  confirmOutOfRange: boolean,
): { body: InitialMeasurementBody | null | undefined; errors: InitialMeasurementErrors } {
  const errors: InitialMeasurementErrors = {};
  const bloodPressure = parseBloodPressure(input, errors);
  const bloodGlucose = parseBloodGlucose(input, errors);
  if (Object.keys(errors).length > 0) return { body: null, errors };
  if (!bloodPressure && !bloodGlucose) return { body: undefined, errors };
  return {
    body: {
      ...(bloodPressure ? { bloodPressure } : {}),
      ...(bloodGlucose ? { bloodGlucose } : {}),
      ...(confirmOutOfRange ? { confirmOutOfRange: true } : {}),
    },
    errors,
  };
}

export function detectOutOfRangeFields(measurement: InitialMeasurementBody | undefined): string[] {
  if (!measurement) return [];
  const fields: string[] = [];
  const bp = measurement.bloodPressure;
  if (bp) {
    if (bp.systolic < BP_LIMITS.systolic.min || bp.systolic > BP_LIMITS.systolic.max) fields.push('systolic');
    if (bp.diastolic < BP_LIMITS.diastolic.min || bp.diastolic > BP_LIMITS.diastolic.max) {
      fields.push('diastolic');
    }
    if (bp.pulse != null && (bp.pulse < BP_LIMITS.pulse.min || bp.pulse > BP_LIMITS.pulse.max)) {
      fields.push('pulse');
    }
  }
  const bg = measurement.bloodGlucose;
  if (bg && bg.unit) {
    const limit = GLUCOSE_LIMITS[bg.unit];
    if (bg.value < limit.min || bg.value > limit.max) fields.push('glucoseValue');
  }
  return fields;
}
