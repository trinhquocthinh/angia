import type { FamilyEnvelopeCrypto } from '@angia/crypto';
import { and, eq, inArray, ne } from 'drizzle-orm';
import { painIssues } from '@src/shared/db/schema/index.js';
import type { FamilyScopedTx } from '@src/shared/db/withFamilyScope.js';
import { painLocationHmacAll } from './painCrypto.js';
import { painIssueWhere } from './painIssueWhere.js';

export async function findTrackingPainIssue(
  tx: FamilyScopedTx,
  familyId: string,
  profileId: string,
  location: { region: string; side: string },
  crypto: FamilyEnvelopeCrypto,
  excludeIssueId?: string,
) {
  return (
    (
      await tx
        .select({ id: painIssues.id })
        .from(painIssues)
        .where(
          and(
            painIssueWhere(familyId, profileId),
            eq(painIssues.status, 'tracking'),
            inArray(painIssues.locationHmac, painLocationHmacAll(crypto, location)),
            excludeIssueId === undefined ? undefined : ne(painIssues.id, excludeIssueId),
          ),
        )
        .limit(1)
    )[0]?.id ?? null
  );
}
