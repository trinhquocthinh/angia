import type { FamilyEnvelopeCrypto } from '@angia/crypto';
import type { BodyLocation } from '@angia/contracts';
import { painIssues } from '@src/shared/db/schema/index.js';
import type { FamilyScopedTx } from '@src/shared/db/withFamilyScope.js';
import type { PainIssueAudit } from '../application/ports.js';
import { findTrackingPainIssue } from './findTrackingPainIssue.js';
import { sealPainIssueFields } from './painCrypto.js';
import { painIssueWhere } from './painIssueWhere.js';
import { readPainSummaries } from './readPainSummaries.js';
import { withPainWrite } from './withPainWrite.js';

export function updateStoredPainIssue(
  tx: FamilyScopedTx,
  familyId: string,
  profileId: string,
  issueId: string,
  value: BodyLocation & { title: string | null },
  audit: PainIssueAudit,
  crypto: FamilyEnvelopeCrypto,
) {
  return withPainWrite(
    tx,
    async (savepoint) => {
      await savepoint
        .update(painIssues)
        .set({
          ...sealPainIssueFields(crypto, familyId, profileId, issueId, value),
          updatedByAccountId: audit.accountId,
          updatedAt: audit.at,
        })
        .where(painIssueWhere(familyId, profileId, issueId));
      const summary = (await readPainSummaries(savepoint, familyId, profileId, crypto, 'all', issueId))[0];
      if (!summary) throw new Error('Không đọc được vấn đề vừa sửa');
      return summary;
    },
    () => findTrackingPainIssue(tx, familyId, profileId, value, crypto, issueId),
  );
}
