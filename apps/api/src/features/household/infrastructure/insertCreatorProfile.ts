import type { HealthMasterKeyRing } from '@angia/crypto';
import { eq } from 'drizzle-orm';
import { accounts } from '@src/shared/db/schema/index.js';
import { withFamilyScope, type FamilyScopedTx } from '@src/shared/db/withFamilyScope.js';
import { loadFamilyEnvelopeCrypto } from '@src/shared/crypto/loadFamilyEnvelopeCrypto.js';
import { createConsentReceipt } from '@src/features/profiles/domain/createConsentReceipt.js';
import { insertStoredProfile } from '@src/features/profiles/infrastructure/profileRowMapper.js';

export async function insertCreatorProfile(
  tx: FamilyScopedTx,
  familyId: string,
  accountId: string,
  birthYear: number,
  masterKeys: HealthMasterKeyRing,
): Promise<void> {
  await withFamilyScope(tx, familyId, async (scoped) => {
    const [account] = await scoped
      .select({ displayName: accounts.displayName })
      .from(accounts)
      .where(eq(accounts.id, accountId));
    if (!account) throw new Error('Không tìm thấy tài khoản tạo nhà');
    const displayName = account.displayName.trim().normalize('NFC').slice(0, 60);
    const receipt = createConsentReceipt(
      { kind: 'self' },
      accountId,
      { id: accountId, displayName },
      new Date(),
    );
    if (!receipt.ok) throw new Error('Không tạo được đồng thuận của người tạo nhà');
    const crypto = await loadFamilyEnvelopeCrypto(scoped, masterKeys, familyId);
    const profile = await insertStoredProfile(
      scoped,
      familyId,
      crypto,
      { displayName, birthYear },
      receipt.value,
    );
    await scoped.update(accounts).set({ healthProfileId: profile.id }).where(eq(accounts.id, accountId));
  });
}
