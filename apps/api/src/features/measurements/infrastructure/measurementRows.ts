import type { FamilyEnvelopeCrypto } from '@angia/crypto';
import {
  openNullableNumeric,
  openNullableText,
  sealNullableNumeric,
  sealNullableText,
} from '@src/shared/crypto/clinicalCryptoHelpers.js';
import type { measurements } from '@src/shared/db/schema/index.js';
import { newId } from '@src/shared/db/schema/newId.js';
import type { Measurement, NewMeasurement } from '../domain/Measurement.js';

type MeasurementRow = typeof measurements.$inferSelect;

export const toDbKind = (kind: Measurement['kind']): MeasurementRow['kind'] =>
  kind === 'glucose' ? 'blood_glucose' : kind;

export function toMeasurement(
  crypto: FamilyEnvelopeCrypto,
  familyId: string,
  row: MeasurementRow,
): Measurement {
  const ownerId = row.healthProfileId;
  const openT = (col: string, val: string | null) =>
    openNullableText(crypto, familyId, ownerId, 'measurements', row.id, col, val);
  const openN = (col: string, val: string | null) =>
    openNullableNumeric(crypto, familyId, ownerId, 'measurements', row.id, col, val);
  const glucoseUnit = openT('glucose_unit', row.glucoseUnit);
  return {
    id: row.id,
    healthProfileId: row.healthProfileId,
    sourceDocumentId: row.sourceDocumentId,
    kind: row.kind === 'blood_glucose' ? 'glucose' : 'blood_pressure',
    measuredOn: row.measuredOn,
    measuredTime: openT('measured_time', row.measuredTime),
    systolic: openN('systolic', row.systolic),
    diastolic: openN('diastolic', row.diastolic),
    pulse: openN('pulse', row.pulse),
    glucoseValue: openN('glucose_value', row.glucoseValue),
    glucoseUnit: glucoseUnit === 'mmol/L' || glucoseUnit === 'mg/dL' ? glucoseUnit : null,
    manualWithoutSource: row.manualWithoutSource,
    createdAt: row.createdAt,
  };
}

export function toMeasurementRow(input: NewMeasurement, familyId: string, crypto: FamilyEnvelopeCrypto) {
  const id = newId();
  const ownerId = input.healthProfileId;
  const sealT = (col: string, val: string | null) =>
    sealNullableText(crypto, familyId, ownerId, 'measurements', id, col, val);
  const sealN = (col: string, val: number | null) =>
    sealNullableNumeric(crypto, familyId, ownerId, 'measurements', id, col, val);
  return {
    ...input,
    id,
    familyId,
    kind: toDbKind(input.kind),
    measuredTime: sealT('measured_time', input.measuredTime),
    systolic: sealN('systolic', input.systolic),
    diastolic: sealN('diastolic', input.diastolic),
    pulse: sealN('pulse', input.pulse),
    glucoseValue: sealN('glucose_value', input.glucoseValue),
    glucoseUnit: sealT('glucose_unit', input.glucoseUnit),
  };
}
