import { eq, sql } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/node-postgres';
import type pg from 'pg';
import * as schema from '../../apps/api/src/shared/db/schema/index.js';
import {
  accountCredentials,
  accounts,
  adminAuditEvents,
  families,
  legalAcceptances,
} from '../../apps/api/src/shared/db/schema/index.js';
import { type FamilyScopedTx } from '../../apps/api/src/shared/db/withFamilyScope.js';
import { createArgon2PasswordHasher } from '../../apps/api/src/shared/identity/infrastructure/createArgon2PasswordHasher.js';
import {
  generateFakeCredentials,
  type FakeAccountSeed,
  type FakeFamilyKey,
} from './generateFakeCredentials.js';
import type { SeedFakeEnv } from './parseSeedFakeOptions.js';
import { readLegalManifest } from './readLegalManifest.js';
import {
  assertEmptyDatabase,
  checkSeedTarget,
  readAfterCounts,
  syncLegalVersions,
  type SeedFakeReport,
} from './readSeedFakeCounts.js';
import { seedFamilyProfilesAndHealth } from './seedFamilyProfilesAndHealth.js';
import { createSeedFakeObjectStorage } from './createSeedFakeObjectStorage.js';
import { withSeedFakeImages, type SeedFakeObjectStorage } from './withSeedFakeImages.js';
import { vnToday } from './seedFakeFamilyVitalsAndPain.js';

export type StoredAccount = FakeAccountSeed & { id: string; legalRef: string };
export type SeededFamily = { key: FakeFamilyKey; id: string; name: string; owner: StoredAccount };

async function insertFakeAccounts(
  tx: FamilyScopedTx,
  seeds: readonly FakeAccountSeed[],
  hashes: readonly string[],
  legalIds: { terms: string; privacy: string },
  now: Date,
): Promise<StoredAccount[]> {
  const inserted = await tx
    .insert(accounts)
    .values(
      seeds.map((s) => ({
        oidcSubject: null,
        usernameNormalized: s.username,
        email: s.email,
        emailVerifiedAt: now,
        displayName: s.displayName,
        familyId: null,
        familyRole: null,
        onboardingCompletedAt: null,
      })),
    )
    .returning({ id: accounts.id, username: accounts.usernameNormalized, legalRef: accounts.legalRef });
  const stored: StoredAccount[] = seeds.map((s) => {
    const row = inserted.find((a) => a.username === s.username)!;
    return { ...s, id: row.id, legalRef: row.legalRef };
  });
  await tx
    .insert(accountCredentials)
    .values(stored.map((a, idx) => ({ accountId: a.id, passwordHash: hashes[idx]!, credentialVersion: 1 })));
  await tx.insert(legalAcceptances).values(
    stored.flatMap((a) => [
      { accountRef: a.legalRef, versionId: legalIds.terms, acceptedAt: now },
      { accountRef: a.legalRef, versionId: legalIds.privacy, acceptedAt: now },
    ]),
  );
  return stored;
}

async function insertFakeFamilies(
  tx: FamilyScopedTx,
  stored: readonly StoredAccount[],
): Promise<SeededFamily[]> {
  const ownerA = stored.find((a) => a.familyKey === 'A' && a.isOwner)!;
  const ownerB = stored.find((a) => a.familyKey === 'B' && a.isOwner)!;
  const [familyA, familyB] = await tx
    .insert(families)
    .values([
      { name: ownerA.familyName!, ownerAccountId: ownerA.id },
      { name: ownerB.familyName!, ownerAccountId: ownerB.id },
    ])
    .returning({ id: families.id, name: families.name });
  const familyIdByKey: Record<FakeFamilyKey, string> = { A: familyA!.id, B: familyB!.id };
  for (const account of stored) {
    if (!account.familyKey || !account.familyRole) continue;
    await tx
      .update(accounts)
      .set({ familyId: familyIdByKey[account.familyKey], familyRole: account.familyRole })
      .where(eq(accounts.id, account.id));
  }
  await tx.insert(adminAuditEvents).values([
    {
      action: 'family_created',
      metadata: {},
      actorAccountId: ownerA.id,
      familyId: familyA!.id,
      targetAccountId: ownerA.id,
    },
    {
      action: 'family_created',
      metadata: {},
      actorAccountId: ownerB.id,
      familyId: familyB!.id,
      targetAccountId: ownerB.id,
    },
  ]);
  return [
    { key: 'A', id: familyA!.id, name: familyA!.name, owner: ownerA },
    { key: 'B', id: familyB!.id, name: familyB!.name, owner: ownerB },
  ];
}

async function buildSeedFakeReport(
  tx: FamilyScopedTx,
  env: SeedFakeEnv,
  now: Date,
  beforeCounts: SeedFakeReport['beforeCounts'],
  familySummaries: SeedFakeReport['families'],
  credentials: FakeAccountSeed[],
): Promise<SeedFakeReport> {
  return {
    env,
    seededAt: now.toISOString(),
    productionCopiedRecords: 0,
    beforeCounts,
    afterCounts: await readAfterCounts(tx),
    families: familySummaries,
    accounts: credentials.map((a) => ({
      username: a.username,
      roleLabel: a.roleLabel,
      hasFamily: a.familyKey !== null,
    })),
  };
}

interface SeedFakeRunOptions {
  env: SeedFakeEnv;
  repoRoot: string;
  now?: Date;
  storage?: SeedFakeObjectStorage;
  beforeCommit?: (result: { report: SeedFakeReport; credentials: FakeAccountSeed[] }) => Promise<void>;
}

export async function runSeedFake(
  client: pg.Client,
  { env, repoRoot, now = new Date(), storage, beforeCommit }: SeedFakeRunOptions,
): Promise<{ report: SeedFakeReport; credentials: FakeAccountSeed[] }> {
  const manifestDocs = await readLegalManifest(repoRoot);
  const credentials = generateFakeCredentials();
  const hasher = createArgon2PasswordHasher();
  const { today, year } = vnToday(now);
  const objects = storage ? undefined : createSeedFakeObjectStorage(process.env);
  try {
    const report = await withSeedFakeImages(storage ?? objects!.storage, (upload) =>
      drizzle(client, { schema }).transaction(async (tx) => {
        await checkSeedTarget(tx, env);
        await tx.execute(sql`SET LOCAL lock_timeout = '5s'`);
        await tx.execute(sql`SET LOCAL statement_timeout = '60s'`);
        await tx.execute(sql`LOCK TABLE public.families, public.accounts IN SHARE ROW EXCLUSIVE MODE`);
        const beforeCounts = await assertEmptyDatabase(tx);
        const legalIds = await syncLegalVersions(tx, manifestDocs);
        const hashes: string[] = [];
        for (const account of credentials) hashes.push(await hasher.hash(account.password));
        const stored = await insertFakeAccounts(tx, credentials, hashes, legalIds, now);
        const familyList = await insertFakeFamilies(tx, stored);
        const familySummaries: SeedFakeReport['families'] = [];
        for (const family of familyList) {
          const members = stored.filter((a) => a.familyKey === family.key);
          const profileCount = await seedFamilyProfilesAndHealth(
            tx,
            family,
            members,
            now,
            today,
            year,
            upload,
          );
          familySummaries.push({
            id: family.id,
            name: family.name,
            ownerUsername: family.owner.username,
            profileCount,
          });
        }
        await tx.execute(sql`SET CONSTRAINTS ALL IMMEDIATE`);
        const resultReport = await buildSeedFakeReport(
          tx,
          env,
          now,
          beforeCounts,
          familySummaries,
          credentials,
        );
        if (beforeCommit) await beforeCommit({ report: resultReport, credentials });
        return resultReport;
      }),
    );
    return { report, credentials };
  } finally {
    objects?.close();
  }
}
