import type { HealthMasterKeyRing } from '@angia/crypto';
import { createGuideRepository } from '@src/features/guide/infrastructure/createGuideRepository.js';
import type { RateLimitDependencies } from '@src/shared/rateLimit/application/ports.js';
import { createProfileTestAccountDeletionDependencies } from './createProfileTestAccountDeletionDependencies.js';
import {
  TEST_HEALTH_MASTER_KEYS,
  createProfileTestDataExportDependencies,
} from './createProfileTestDataExportDependencies.js';
import { createHouseholdLeaveRepository } from '@src/features/household/infrastructure/createHouseholdLeaveRepository.js';
import { createHouseholdDependencies } from '@src/features/household/infrastructure/createHouseholdDependencies.js';
import { createLegalRepository } from '@src/features/legal/infrastructure/createLegalRepository.js';
import { createStubAccountDeps } from './createStubAccountDeps.js';
import { createStubScanQuotaDeps } from './createStubScanQuotaDeps.js';
import { createStubAiBillingDeps } from './createStubAiBillingDeps.js';
import { createStubAiRoutingDeps } from './createStubAiRoutingDeps.js';
import { createStubAiBudgetDeps } from '@src/shared/test/createStubAiBudgetDeps.js';
import { createProfileLinkRepository } from '@src/features/profileLinks/infrastructure/createProfileLinkRepository.js';
import { createProfileLinkTokenCodec } from '@src/features/profileLinks/infrastructure/createProfileLinkTokenCodec.js';
import { randomUUID } from 'node:crypto';
import { createProfileTestQueues } from './createProfileTestQueues.js';
import pg from 'pg';
import type { PgBoss } from 'pg-boss';
import { createApp } from '@src/createApp.js';
import { createDocumentRepository } from '@src/features/documents/infrastructure/createDocumentRepository.js';
import { createReviewRepository } from '@src/features/documents/infrastructure/createReviewRepository.js';
import { createSanitizeQueue } from '@src/features/documents/infrastructure/createSanitizeQueue.js';
import { createDeletionRepository } from '@src/features/documents/infrastructure/createDeletionRepository.js';
import { createPurgeQueue } from '@src/features/documents/infrastructure/createPurgeQueue.js';
import { newId } from '@src/shared/db/schema/newId.js';
import { createProfileRepository } from '@src/features/profiles/infrastructure/createProfileRepository.js';
import { createSessionRepository } from '@src/shared/auth/infrastructure/createSessionRepository.js';
import { createDatabase, type Database } from '@src/shared/db/createDatabase.js';
import { createPgBoss } from '@src/shared/queue/createPgBoss.js';
import { createFamilyUsageRepository } from '@src/features/familyQuota/infrastructure/createFamilyUsageRepository.js';
import type { QuotaLimits } from '@src/features/familyQuota/domain/FamilyQuota.js';
import { buildProfileTestHealthRepos } from './buildProfileTestHealthRepos.js';
import { TEST_AI_POLICY, TEST_HEAVY_RATE_LIMIT, TEST_QUOTA_POLICY } from './testQuotaPolicy.js';
import { createMemoryObjectStorage } from './createMemoryObjectStorage.js';
import { createSilentLogger } from './createSilentLogger.js';
import { createStubAuthDeps } from './createStubAuthDeps.js';
import { createFakeFamilyAdminRepository } from './createFakeFamilyAdminRepository.js';
import { createDbFamilyObjectKeyProvider } from '@src/shared/crypto/createDbFamilyObjectKeyProvider.js';
import { seedFamilyDataKey } from './seedFamilyCryptoHelpers.js';
import { seedAccount, seedSession, TEST_COOKIE_SECRET, type SeededSession } from './seedAuthFixtures.js';
import { startMigratedTestDatabase } from './startMigratedTestDatabase.js';
import { trackPoolClientClosures } from './trackPoolClientClosures.js';
import type { BinaryStreamLimitsConfig } from '@src/shared/http/createBinaryStreamGuard.js';
import type { PushDependencies } from '@src/features/pushSubscriptions/application/ports.js';
import type { RedactionSuggestionDependencies } from '@src/features/documents/application/redactionSuggestionPorts.js';

export interface ProfileTestOptions {
  accountRateLimit?: RateLimitDependencies;
  now?: () => Date;
  push?: (db: Database) => PushDependencies;
  redactionSuggestions?: RedactionSuggestionDependencies;
  quota?: Partial<QuotaLimits>;
  heavyRateLimit?: { perMinute: number; now(): number } & BinaryStreamLimitsConfig;
  healthDataMasterKeys?: HealthMasterKeyRing;
  encryptObjects?: boolean;
}

function profileTestAccount(options: ProfileTestOptions) {
  const account = createStubAccountDeps();
  if (options.accountRateLimit) account.rateLimit = options.accountRateLimit;
  return account;
}

function createTestHouseholdDeps(database: Database, appBaseUrl: string, options: ProfileTestOptions) {
  return createHouseholdDependencies(
    database,
    appBaseUrl,
    'test-invitation-key'.repeat(3),
    options.healthDataMasterKeys ?? TEST_HEALTH_MASTER_KEYS,
  );
}

function createTestExportDeps(
  database: Database,
  boss: PgBoss,
  reader: ReturnType<typeof createMemoryObjectStorage>['reader'],
  options: ProfileTestOptions,
) {
  return createProfileTestDataExportDependencies(
    database,
    boss,
    reader,
    options.now,
    options.healthDataMasterKeys ?? TEST_HEALTH_MASTER_KEYS,
  );
}

function buildFeatureDeps(
  database: Database,
  appBaseUrl: string,
  memory: ReturnType<typeof createMemoryObjectStorage>,
  boss: PgBoss,
  options: ProfileTestOptions,
) {
  const masterKeys = options.healthDataMasterKeys ?? TEST_HEALTH_MASTER_KEYS;
  const quota = { ...TEST_QUOTA_POLICY, limits: { ...TEST_QUOTA_POLICY.limits, ...options.quota } };
  return {
    guide: { repository: createGuideRepository(database) },
    accountDeletion: createProfileTestAccountDeletionDependencies(
      database,
      boss,
      memory.profileStorage,
      masterKeys,
    ),
    householdLeave: {
      repository: createHouseholdLeaveRepository(database, boss, masterKeys),
      storage: memory.profileStorage,
      logger: createSilentLogger(),
    },
    ...createTestHouseholdDeps(database, appBaseUrl, options),
    legal: createLegalRepository(database),
    dataExport: createTestExportDeps(database, boss, memory.reader, options),
    profiles: {
      repository: createProfileRepository(database, boss, masterKeys, options.now),
      storage: memory.profileStorage,
    },
    profileLinks: {
      repository: createProfileLinkRepository(database, masterKeys),
      codec: createProfileLinkTokenCodec(TEST_COOKIE_SECRET),
      now: options.now ?? (() => new Date()),
      newId: randomUUID,
      appBaseUrl,
    },
    documents: {
      repository: createDocumentRepository(database, createSanitizeQueue(boss)),
      newId,
      storage: memory.storage,
      quota,
      deletion: {
        repository: createDeletionRepository(database, masterKeys, options.now),
        purgeQueue: createPurgeQueue(boss),
      },
    },
    review: { repository: createReviewRepository(database, masterKeys, options.now), reader: memory.reader },
    familyUsage: { repository: createFamilyUsageRepository(database), quota, ai: TEST_AI_POLICY },
  };
}

function buildApp(
  database: Database,
  appBaseUrl: string,
  memory: ReturnType<typeof createMemoryObjectStorage>,
  boss: PgBoss,
  options: ProfileTestOptions,
) {
  const masterKeys = options.healthDataMasterKeys ?? TEST_HEALTH_MASTER_KEYS;
  const stub = createStubAuthDeps();
  return createApp({
    ...buildFeatureDeps(database, appBaseUrl, memory, boss, options),
    ...buildProfileTestHealthRepos(database, masterKeys, options.now),
    account: profileTestAccount(options),
    ...(options.push ? { push: options.push(database) } : {}),
    ...(options.redactionSuggestions ? { redactionSuggestions: options.redactionSuggestions } : {}),
    healthProbes: { db: () => Promise.resolve(), storage: () => Promise.resolve() },
    auth: {
      ...stub,
      cookieSecret: TEST_COOKIE_SECRET,
      login: {
        ...stub.login,
        now: options.now ?? stub.login.now,
        sessions: createSessionRepository(database),
      },
    },
    familyAdmin: createFakeFamilyAdminRepository().repository,
    aiBudget: createStubAiBudgetDeps(),
    aiRouting: createStubAiRoutingDeps(),
    aiBilling: createStubAiBillingDeps(),
    scanQuota: createStubScanQuotaDeps(),
    heavyRateLimit: options.heavyRateLimit ?? TEST_HEAVY_RATE_LIMIT,
  });
}

function buildSessionHelpers(
  app: ReturnType<typeof createApp>,
  owner: pg.Client,
  masterKeys: HealthMasterKeyRing,
) {
  const family = async () => {
    const id = randomUUID();
    await owner.query('INSERT INTO families(id,name) VALUES ($1,$2)', [id, 'Nhà']);
    await seedFamilyDataKey(owner, id, masterKeys);
    return id;
  };
  const session = async (
    familyId: string,
    role: 'main' | 'member' = 'main',
    displayName = 'Người chăm',
    admin = false,
  ) => seedSession(owner, await seedAccount(owner, { familyId, familyRole: role, displayName, admin }));
  const call = (user: SeededSession, method: string, path: string, body?: unknown) =>
    app.request(path, {
      method,
      headers: { cookie: user.cookie, 'x-csrf-token': user.csrf, 'content-type': 'application/json' },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
  return { family, session, call };
}

export async function startProfileTestApp(
  appBaseUrl = 'http://localhost:5173',
  options: ProfileTestOptions = {},
) {
  const masterKeys = options.healthDataMasterKeys ?? TEST_HEALTH_MASTER_KEYS;
  const db = await startMigratedTestDatabase();
  const owner = new pg.Client({ connectionString: db.ownerUrl });
  await owner.connect();
  const pool = new pg.Pool({ connectionString: db.appUrl });
  const waitForClientClosures = trackPoolClientClosures(pool);
  const database = createDatabase(pool);
  const objectKeyProvider = createDbFamilyObjectKeyProvider(database, masterKeys);
  const memory = createMemoryObjectStorage(options.encryptObjects ? objectKeyProvider : undefined);
  // pg-boss thật trên role app (migrate:false) như server.ts; job chỉ được gửi, không có worker xử lý.
  const boss = createPgBoss(db.appUrl, createSilentLogger());
  await boss.start();
  await createProfileTestQueues(boss);
  const app = buildApp(database, appBaseUrl, memory, boss, options);
  const { family, session, call } = buildSessionHelpers(app, owner, masterKeys);
  const stop = async () => {
    await boss.stop({ graceful: false });
    await pool.end();
    await waitForClientClosures();
    await owner.end();
    await db.container.stop();
  };
  return {
    app,
    owner,
    pool,
    family,
    session,
    call,
    stop,
    database,
    boss,
    objects: memory.objects,
    failNthPut: memory.failNthPut,
    holdNextPut: memory.holdNextPut,
    failNextDeletePrefix: memory.failNextDeletePrefix,
    codec: createProfileLinkTokenCodec(TEST_COOKIE_SECRET),
    encryptObjects: Boolean(options.encryptObjects),
    objectKeyProvider,
    masterKeys,
  };
}
export type ProfileTestApp = Awaited<ReturnType<typeof startProfileTestApp>>;
