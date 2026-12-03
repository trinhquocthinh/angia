import type { FamilyEnvelopeCrypto } from '@angia/crypto';
import { painIssues } from '@src/shared/db/schema/index.js';
import { newId } from '@src/shared/db/schema/newId.js';
import type { FamilyScopedTx } from '@src/shared/db/withFamilyScope.js';
import type { NewPainIssue } from '../application/ports.js';
import { findTrackingPainIssue } from './findTrackingPainIssue.js';
import { sealPainIssueFields } from './painCrypto.js';
import { painEntryStore } from './painEntryStore.js';
import { readPainDetail } from './readPainDetail.js';
import { withPainWrite } from './withPainWrite.js';

export function insertStoredPainIssue(
  tx: FamilyScopedTx,
  familyId: string,
  input: NewPainIssue,
  crypto: FamilyEnvelopeCrypto,
) {
  return withPainWrite(
    tx,
    async (savepoint) => {
      const id = newId();
      const [row] = await savepoint
        .insert(painIssues)
        .values({
          id,
          familyId,
          healthProfileId: input.profileId,
          ...sealPainIssueFields(crypto, familyId, input.profileId, id, input),
          status: 'tracking',
          createdByAccountId: input.accountId,
          updatedByAccountId: input.accountId,
          createdAt: input.at,
          updatedAt: input.at,
        })
        .returning({ id: painIssues.id });
      if (!row) throw new Error('Không tạo được vấn đề đau');
      await painEntryStore(savepoint, familyId, async () => crypto).insertEntry(
        input.profileId,
        row.id,
        input.firstEntry,
        input,
      );
      const detail = await readPainDetail(savepoint, familyId, input.profileId, row.id, crypto);
      if (!detail) throw new Error('Không đọc được vấn đề vừa tạo');
      return detail;
    },
    () => findTrackingPainIssue(tx, familyId, input.profileId, input, crypto),
  );
}
