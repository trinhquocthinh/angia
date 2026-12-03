import type { FamilyEnvelopeCrypto } from '@angia/crypto';
import { labResults } from '@src/shared/db/schema/index.js';
import type { FamilyScopedTx } from '@src/shared/db/withFamilyScope.js';
import type { LabResult, NewLabResult } from '../domain/LabResult.js';
import { toLabResult, toLabResultRow } from './labResultRows.js';

// Mỗi chỉ số một dòng, giữ nguyên văn (BR-022); tên chuẩn hóa để vẽ chuỗi biến thiên (SPEC-021).
export async function insertLabResults(
  tx: FamilyScopedTx,
  familyId: string,
  inputs: NewLabResult[],
  crypto: FamilyEnvelopeCrypto,
): Promise<LabResult[]> {
  if (inputs.length === 0) return [];
  const rows = await tx
    .insert(labResults)
    .values(inputs.map((input) => toLabResultRow(crypto, familyId, input)))
    .returning();
  return rows.map((row) => toLabResult(crypto, familyId, row));
}
