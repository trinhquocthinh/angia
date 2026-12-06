import { and, eq } from 'drizzle-orm';
import { accounts, families } from '../../apps/api/src/shared/db/schema/index.js';
import type { FamilyScopedTx } from '../../apps/api/src/shared/db/withFamilyScope.js';
import { SeedFakeError } from './SeedFakeError.js';

export async function readSeedDemoFamily(tx: FamilyScopedTx, username: string) {
  const [row] = await tx
    .select({ familyId: families.id, ownerAccountId: accounts.id })
    .from(accounts)
    .innerJoin(families, and(eq(families.ownerAccountId, accounts.id), eq(families.id, accounts.familyId)))
    .where(eq(accounts.usernameNormalized, username));
  if (!row)
    throw new SeedFakeError(
      `Tài khoản ${username} không tồn tại hoặc không phải chủ hộ của gia đình hiện tại.`,
    );
  return row;
}
