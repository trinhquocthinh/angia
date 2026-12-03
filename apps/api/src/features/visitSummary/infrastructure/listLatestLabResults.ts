import type { FamilyEnvelopeCrypto } from '@angia/crypto';
import { and, desc, eq, lte } from 'drizzle-orm';
import { toLabResult } from '@src/features/labResults/infrastructure/labResultRows.js';
import { normalizeName } from '@src/features/prescriptions/domain/normalizeName.js';
import { labResults } from '@src/shared/db/schema/index.js';
import type { FamilyScopedTx } from '@src/shared/db/withFamilyScope.js';
import type { LabResult } from '@src/features/labResults/domain/LabResult.js';

// SPEC-024: một bản mới nhất mỗi tên, kể cả trước from; lọc trùng theo tên giải mã để an toàn khi xoay DEK.
export async function listLatestLabResults(
  tx: FamilyScopedTx,
  familyId: string,
  profileId: string,
  to: string,
  crypto: FamilyEnvelopeCrypto,
): Promise<LabResult[]> {
  const rows = await tx
    .select()
    .from(labResults)
    .where(
      and(
        eq(labResults.familyId, familyId),
        eq(labResults.healthProfileId, profileId),
        lte(labResults.resultDate, to),
      ),
    )
    .orderBy(desc(labResults.resultDate), desc(labResults.createdAt), desc(labResults.id));

  const seen = new Set<string>();
  const latest: LabResult[] = [];
  for (const row of rows) {
    const result = toLabResult(crypto, familyId, row);
    const key = normalizeName(result.testName);
    if (seen.has(key)) continue;
    seen.add(key);
    latest.push(result);
  }
  return latest;
}
