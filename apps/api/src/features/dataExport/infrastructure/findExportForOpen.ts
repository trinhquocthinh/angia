import { and, eq, sql } from 'drizzle-orm';
import type { Database } from '@src/shared/db/createDatabase.js';
import { accounts, dataExports, healthProfiles } from '@src/shared/db/schema/index.js';
import { withFamilyScope } from '@src/shared/db/withFamilyScope.js';
import type { OpenableExportRecord } from '../application/ports.js';

type Tx = Parameters<Parameters<Database['transaction']>[0]>[0];

async function hasValidProfileInFamily(
  tx: Tx,
  familyId: string,
  profileId: string,
  requesterId: string,
  requireUnlinked: boolean,
): Promise<boolean> {
  return withFamilyScope(tx, familyId, async (scoped) => {
    const [profile] = await scoped
      .select({ id: healthProfiles.id })
      .from(healthProfiles)
      .where(
        and(
          eq(healthProfiles.id, profileId),
          eq(healthProfiles.familyId, familyId),
          requireUnlinked
            ? sql`NOT EXISTS (SELECT 1 FROM accounts a WHERE a.health_profile_id = ${profileId} AND a.id <> ${requesterId})`
            : sql`true`,
        ),
      );
    return Boolean(profile);
  });
}

// SPEC-086/087: kiểm lại tài khoản, vai trò và hiệu lực nhà/hồ sơ ngay trước khi giải mã ZIP.
export async function findExportForOpen(
  db: Database,
  accountId: string,
  id: string,
): Promise<OpenableExportRecord | null> {
  return db.transaction(async (tx) => {
    const [row] = await tx
      .select({
        id: dataExports.id,
        profileId: dataExports.profileId,
        status: dataExports.status,
        objectKey: dataExports.objectKey,
        expiresAt: dataExports.expiresAt,
        kekId: dataExports.kekId,
        wrappedKey: dataExports.wrappedKey,
        createdAt: dataExports.createdAt,
      })
      .from(dataExports)
      .where(and(eq(dataExports.id, id), eq(dataExports.accountId, accountId)))
      .for('update');
    if (!row) return null;

    const [account] = await tx
      .select({
        deletedAt: accounts.deletedAt,
        familyId: accounts.familyId,
        familyRole: accounts.familyRole,
        healthProfileId: accounts.healthProfileId,
      })
      .from(accounts)
      .where(eq(accounts.id, accountId));

    let valid = Boolean(account && account.deletedAt === null);
    if (valid && row.profileId !== null) {
      valid =
        account!.familyId !== null &&
        account!.familyRole === 'main' &&
        (await hasValidProfileInFamily(tx, account!.familyId, row.profileId, accountId, true));
    } else if (valid && account!.familyId !== null && account!.healthProfileId !== null) {
      valid = await hasValidProfileInFamily(
        tx,
        account!.familyId,
        account!.healthProfileId,
        accountId,
        false,
      );
    }

    if (!valid) {
      await tx.delete(dataExports).where(eq(dataExports.id, row.id));
      return null;
    }

    return {
      id: row.id,
      status: row.status,
      objectKey: row.objectKey,
      expiresAt: row.expiresAt,
      kekId: row.kekId,
      wrappedKey: row.wrappedKey,
      createdAt: row.createdAt,
    };
  });
}
