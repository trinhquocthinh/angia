import { eq, sql } from 'drizzle-orm';
import type { LocalCredentialLookup } from '@src/shared/auth/application/ports.js';
import type { Database } from '@src/shared/db/createDatabase.js';
import { accounts, accountCredentials, families, medicationCourses } from '@src/shared/db/schema/index.js';
import { withFamilyScope } from '@src/shared/db/withFamilyScope.js';
import { withSelfScope } from '@src/shared/db/withSelfScope.js';

async function checkHasMedicationData(
  db: Database,
  row: { familyId: string | null; familyRole: string | null; healthProfileId: string | null } | undefined,
): Promise<boolean> {
  if (!row?.familyId) return false;
  if (row.familyRole === 'main') {
    const found = await withFamilyScope(db, row.familyId, (tx) =>
      tx.select({ id: medicationCourses.id }).from(medicationCourses).limit(1),
    );
    return found.length > 0;
  }
  if (row.familyRole === 'member' && row.healthProfileId) {
    const profileId = row.healthProfileId;
    const found = await withSelfScope(db, { familyId: row.familyId, profileId }, (tx) =>
      tx
        .select({ id: medicationCourses.id })
        .from(medicationCourses)
        .where(eq(medicationCourses.healthProfileId, profileId))
        .limit(1),
    );
    return found.length > 0;
  }
  return false;
}

// accounts/account_credentials/families không áp RLS; kiểm tra thuốc bọc qua withFamilyScope/withSelfScope.
export function createLocalCredentialLookup(db: Database): LocalCredentialLookup {
  return async (accountId) => {
    const [row] = await db
      .select({
        familyId: accounts.familyId,
        familyRole: accounts.familyRole,
        healthProfileId: accounts.healthProfileId,
        isOwner: sql<boolean>`COALESCE(${families.ownerAccountId} = ${accounts.id}, false)`,
        credentialAccountId: accountCredentials.accountId,
        email: accounts.email,
        emailVerified: sql<boolean>`${accounts.emailVerifiedAt} IS NOT NULL`,
        pendingEmail: accounts.pendingEmail,
        onboardingCompletedAt: accounts.onboardingCompletedAt,
      })
      .from(accounts)
      .leftJoin(accountCredentials, eq(accountCredentials.accountId, accounts.id))
      .leftJoin(families, eq(families.id, accounts.familyId))
      .where(eq(accounts.id, accountId))
      .limit(1);
    const hasMedicationData = await checkHasMedicationData(db, row);
    return {
      isOwner: row?.isOwner ?? false,
      hasLocalCredential: row?.credentialAccountId != null,
      email: row?.email ?? null,
      emailVerified: row?.emailVerified ?? false,
      pendingEmail: row?.pendingEmail ?? null,
      onboardingCompletedAt: row?.onboardingCompletedAt ?? null,
      hasMedicationData,
    };
  };
}
