import { TEST_HEALTH_MASTER_KEYS } from './createProfileTestDataExportDependencies.js';
import { createHouseholdRepository } from '@src/features/household/infrastructure/createHouseholdRepository.js';
import { createLegalRepository } from '@src/features/legal/infrastructure/createLegalRepository.js';
import { createScanQuotaRepository } from '@src/features/scanQuota/infrastructure/createScanQuotaRepository.js';
import { createAiBillingRepository } from '@src/features/aiBilling/infrastructure/createAiBillingRepository.js';
import { createAiRoutingRepository } from '@src/features/aiRouting/infrastructure/createAiRoutingRepository.js';
import { createStubReviewDeps } from './createStubReviewDeps.js';
import { createStubDocumentDeps } from './createStubDocumentDeps.js';
import { createStubProfileLinkDeps } from '@src/shared/test/createStubProfileLinkDeps.js';
import { createStubProfileDeps } from '@src/shared/test/createStubProfileDeps.js';
import { randomUUID } from 'node:crypto';
import { REQUEUE_AWAITING_BUDGET_QUEUE, REQUEUE_AWAITING_BUDGET_QUEUE_OPTIONS } from '@angia/contracts';
import pg from 'pg';
import { createApp } from '@src/createApp.js';
import { createAiBudgetRepository } from '@src/features/family/infrastructure/createAiBudgetRepository.js';
import { createFamilyAdminRepository } from '@src/features/family/infrastructure/createFamilyAdminRepository.js';
import { createSessionRepository } from '@src/shared/auth/infrastructure/createSessionRepository.js';
import { createDatabase, type Database } from '@src/shared/db/createDatabase.js';
import type { PgBoss } from 'pg-boss';
import { runMigrations } from '@src/shared/db/runMigrations.js';
import { createPgBoss } from '@src/shared/queue/createPgBoss.js';
import { createSilentLogger } from './createSilentLogger.js';
import { createStubAuthDeps } from './createStubAuthDeps.js';
import { type SeededSession, seedAccount, seedSession, TEST_COOKIE_SECRET } from './seedAuthFixtures.js';
import { startTestDatabase } from './startTestDatabase.js';

interface MembershipRow {
  family_id: string | null;
  family_role: 'main' | 'member' | null;
  health_profile_id: string | null;
}

// App thật trên PostgreSQL Testcontainers (role app NOBYPASSRLS) cho test route /api/admin/*.
// Ngân sách AI toàn hệ thống (SPEC-013) trên DB + pg-boss thật.
const budgetAdminDeps = (database: Database, boss: PgBoss) => ({
  aiBudget: {
    repository: createAiBudgetRepository(database, boss),
    defaultMonthlyCapUsd: 5,
    now: () => new Date(),
  },
});

// Lượt mặc định 0 và dự toán 0.1 USD/lượt, dự phòng 0 giữ phép tính của các ca CP5.3; ca CP5.5 truyền riêng.
export const TEST_SCAN_QUOTA_DEFAULTS = {
  monthlyScans: 0,
  reserveBasisPoints: 0,
  initialCostPerScanUsd: '0.1',
};
const scanQuotaAdminDeps = (
  database: Database,
  boss: PgBoss,
  now: () => Date = () => new Date(),
  defaults = TEST_SCAN_QUOTA_DEFAULTS,
) => ({
  repository: createScanQuotaRepository(database, defaults, boss),
  now,
  defaultMonthlyCapUsd: 5,
});

interface AdminTestOptions {
  aiBillingNow?: () => Date;
  scanQuotaNow?: () => Date;
  scanQuotaDefaults?: typeof TEST_SCAN_QUOTA_DEFAULTS;
}
export async function startAdminTestApp(options: AdminTestOptions = {}) {
  const db = await startTestDatabase();
  await runMigrations(db.ownerUrl);
  const owner = new pg.Client({ connectionString: db.ownerUrl });
  await owner.connect();
  const pool = new pg.Pool({ connectionString: db.appUrl });
  const database = createDatabase(pool);
  const stub = createStubAuthDeps();
  const boss = createPgBoss(db.appUrl, createSilentLogger());
  await boss.start();
  await boss.createQueue(REQUEUE_AWAITING_BUDGET_QUEUE, REQUEUE_AWAITING_BUDGET_QUEUE_OPTIONS);
  const app = createApp({
    profileLinks: createStubProfileLinkDeps(),
    documents: createStubDocumentDeps(),
    ...createStubReviewDeps(),
    household: createHouseholdRepository(database, TEST_HEALTH_MASTER_KEYS),
    legal: createLegalRepository(database),
    healthProbes: { db: () => Promise.resolve(), storage: () => Promise.resolve() },
    auth: {
      ...stub,
      login: { ...stub.login, sessions: createSessionRepository(database) },
      cookieSecret: TEST_COOKIE_SECRET,
    },
    profiles: createStubProfileDeps(),
    familyAdmin: createFamilyAdminRepository(database),
    scanQuota: scanQuotaAdminDeps(database, boss, options.scanQuotaNow, options.scanQuotaDefaults),
    ...budgetAdminDeps(database, boss),
    aiBilling: {
      repository: createAiBillingRepository(pool),
      now: options.aiBillingNow ?? (() => new Date()),
    },
    aiRouting: { repository: createAiRoutingRepository(database), now: () => new Date() },
  });

  const call = (session: SeededSession, method: string, path: string, body?: unknown) =>
    app.request(path, {
      method,
      headers: { cookie: session.cookie, 'x-csrf-token': session.csrf, 'content-type': 'application/json' },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });

  const seedFamily = async (name = 'Nhà') => {
    const id = randomUUID();
    await owner.query(`INSERT INTO families (id, name) VALUES ($1, $2)`, [id, name]);
    return id;
  };

  const membershipOf = async (accountId: string) =>
    (
      await owner.query<MembershipRow>(
        `SELECT family_id, family_role, health_profile_id FROM accounts WHERE id = $1`,
        [accountId],
      )
    ).rows[0];

  const admin = await seedSession(owner, await seedAccount(owner, { admin: true }));

  const stop = async () => {
    await boss.stop({ graceful: false });
    await pool.end();
    await owner.end();
    await db.container.stop();
  };

  return { app, owner, pool, database, admin, call, seedFamily, membershipOf, stop };
}

export type AdminTestApp = Awaited<ReturnType<typeof startAdminTestApp>>;
