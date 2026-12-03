import type { FamilyEnvelopeCrypto } from '@angia/crypto';
import { and, asc, eq } from 'drizzle-orm';
import { labResults } from '@src/shared/db/schema/index.js';
import type { FamilyScopedTx } from '@src/shared/db/withFamilyScope.js';
import type { LabResult } from '../domain/LabResult.js';
import { toLabResult } from './labResultRows.js';

// Chỉ số đã lưu của hồ sơ trong một ngày trả kết quả, kể cả bản nhập trực tiếp (SPEC-012).
export async function findLabResultsOn(
  tx: FamilyScopedTx,
  familyId: string,
  healthProfileId: string,
  resultDate: string,
  crypto: FamilyEnvelopeCrypto,
): Promise<LabResult[]> {
  const rows = await tx
    .select()
    .from(labResults)
    .where(
      and(
        eq(labResults.familyId, familyId),
        eq(labResults.healthProfileId, healthProfileId),
        eq(labResults.resultDate, resultDate),
      ),
    )
    .orderBy(asc(labResults.createdAt), asc(labResults.id));
  return rows.map((row) => toLabResult(crypto, familyId, row));
}
