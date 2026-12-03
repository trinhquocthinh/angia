import type { FamilyEnvelopeCrypto } from '@angia/crypto';
import {
  openNullableText,
  openText,
  sealNullableText,
  sealText,
} from '@src/shared/crypto/clinicalCryptoHelpers.js';
import type { labResults } from '@src/shared/db/schema/index.js';
import { newId } from '@src/shared/db/schema/newId.js';
import type { LabResult, NewLabResult } from '../domain/LabResult.js';

type LabResultRow = typeof labResults.$inferSelect;

export function toLabResultRow(crypto: FamilyEnvelopeCrypto, familyId: string, input: NewLabResult) {
  const id = newId();
  const ownerId = input.healthProfileId;
  const seal = (col: string, val: string) => sealText(crypto, familyId, ownerId, 'lab_results', id, col, val);
  const sealNull = (col: string, val: string | null) =>
    sealNullableText(crypto, familyId, ownerId, 'lab_results', id, col, val);
  return {
    ...input,
    id,
    familyId,
    testName: seal('test_name', input.testName),
    testNameNormalized: crypto.blindIndex('lab_results', 'test_name_normalized', input.testName),
    value: seal('value', input.value),
    unit: sealNull('unit', input.unit),
    referenceRange: sealNull('reference_range', input.referenceRange),
    facility: sealNull('facility', input.facility),
  };
}

export function toLabResult(crypto: FamilyEnvelopeCrypto, familyId: string, row: LabResultRow): LabResult {
  const ownerId = row.healthProfileId;
  const open = (col: string, val: string) =>
    openText(crypto, familyId, ownerId, 'lab_results', row.id, col, val);
  const openNull = (col: string, val: string | null) =>
    openNullableText(crypto, familyId, ownerId, 'lab_results', row.id, col, val);
  return {
    id: row.id,
    healthProfileId: row.healthProfileId,
    sourceDocumentId: row.sourceDocumentId,
    resultDate: row.resultDate,
    testName: open('test_name', row.testName),
    value: open('value', row.value),
    unit: openNull('unit', row.unit),
    referenceRange: openNull('reference_range', row.referenceRange),
    facility: openNull('facility', row.facility),
    manualWithoutSource: row.manualWithoutSource,
    createdAt: row.createdAt,
  };
}
