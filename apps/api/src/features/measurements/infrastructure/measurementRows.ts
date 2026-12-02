import type { measurements } from '@src/shared/db/schema/index.js';
import type { Measurement, NewMeasurement } from '../domain/Measurement.js';

type MeasurementRow = typeof measurements.$inferSelect;

const toNum = (v: string | null): number | null => (v === null ? null : Number(v));
const toStr = (v: number | null): string | null => (v === null ? null : String(v));

// Cột DB dùng `blood_glucose` và text (tới khi mã hóa S3-T3); hợp đồng API dùng `glucose` và number.
export const toDbKind = (kind: Measurement['kind']): MeasurementRow['kind'] =>
  kind === 'glucose' ? 'blood_glucose' : kind;

export function toMeasurement(row: MeasurementRow): Measurement {
  return {
    id: row.id,
    healthProfileId: row.healthProfileId,
    sourceDocumentId: row.sourceDocumentId,
    kind: row.kind === 'blood_glucose' ? 'glucose' : 'blood_pressure',
    measuredOn: row.measuredOn,
    measuredTime: row.measuredTime,
    systolic: toNum(row.systolic),
    diastolic: toNum(row.diastolic),
    pulse: toNum(row.pulse),
    glucoseValue: toNum(row.glucoseValue),
    glucoseUnit: row.glucoseUnit === 'mmol/L' || row.glucoseUnit === 'mg/dL' ? row.glucoseUnit : null,
    manualWithoutSource: row.manualWithoutSource,
    createdAt: row.createdAt,
  };
}

export function toMeasurementRow(input: NewMeasurement, familyId: string) {
  return {
    ...input,
    familyId,
    kind: toDbKind(input.kind),
    systolic: toStr(input.systolic),
    diastolic: toStr(input.diastolic),
    pulse: toStr(input.pulse),
    glucoseValue: toStr(input.glucoseValue),
  };
}
