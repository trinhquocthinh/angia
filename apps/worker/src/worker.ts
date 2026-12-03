import { registerMonitorRegistrationsJob } from '@src/jobs/registerMonitorRegistrationsJob.js';
import { createRegistrationMonitorDependencies } from '@src/features/registrationMonitor/infrastructure/createRegistrationMonitorDependencies.js';
import { registerPurgeRateLimitBucketsJob } from '@src/jobs/registerPurgeRateLimitBucketsJob.js';
import { createRateLimitCleanupRepository } from '@src/features/rateLimitCleanup/infrastructure/createRateLimitCleanupRepository.js';
import { registerPurgeDeletedUsernamesJob } from '@src/jobs/registerPurgeDeletedUsernamesJob.js';
import { createDeletedUsernameCleanupRepository } from '@src/features/deletedUsernameCleanup/infrastructure/createDeletedUsernameCleanupRepository.js';
import { registerCleanupDataExportsJob } from '@src/jobs/registerCleanupDataExportsJob.js';
import { createCleanupDataExportsRepository } from '@src/features/dataExportCleanup/infrastructure/createCleanupDataExportsRepository.js';
import { createCleanupDataExportsStorage } from '@src/features/dataExportCleanup/infrastructure/createCleanupDataExportsStorage.js';
import { registerBuildDataExportJob } from '@src/jobs/registerBuildDataExportJob.js';
import { createDataExportRepository } from '@src/features/dataExport/infrastructure/createDataExportRepository.js';
import { createExportArchive } from '@src/features/dataExport/infrastructure/createExportArchive.js';
import { createExportImageReader } from '@src/features/dataExport/infrastructure/createExportImageReader.js';
import { createSmtpMailer } from '@src/shared/mailer/createSmtpMailer.js';
import { registerSendTransactionalEmailJob } from '@src/jobs/registerSendTransactionalEmailJob.js';
import { createSanitizeRepository } from '@src/features/documentSanitize/infrastructure/createSanitizeRepository.js';
import { createSanitizeStorage } from '@src/features/documentSanitize/infrastructure/createSanitizeStorage.js';
import { createJpegSanitizer } from '@src/features/documentSanitize/infrastructure/createJpegSanitizer.js';
import { handleSanitizeDocumentImageJob } from '@src/jobs/handleSanitizeDocumentImageJob.js';
import { registerSanitizeDocumentImageJob } from '@src/jobs/registerSanitizeDocumentImageJob.js';
import { createBillingRepository } from '@src/features/aiBilling/infrastructure/createBillingRepository.js';
import { createProviderBillingReader } from '@src/features/aiBilling/infrastructure/createProviderBillingReader.js';
import { registerSyncProviderBillingJob } from '@src/jobs/registerSyncProviderBillingJob.js';
import { createAiRoutingReader } from '@src/features/aiRouting/infrastructure/createAiRoutingReader.js';
import { createExtractionAttempts } from '@src/features/aiRouting/infrastructure/createExtractionAttempts.js';
import { v7 as newId } from 'uuid';
import { createDocumentImageReader } from '@src/features/extraction/infrastructure/createDocumentImageReader.js';
import pg from 'pg';
import { pino } from 'pino';
import { createExtractionRepository } from '@src/features/extraction/infrastructure/createExtractionRepository.js';
import { createFakeExtractor } from '@src/features/extraction/infrastructure/createFakeExtractor.js';
import { createS3ObjectReader } from '@src/features/extraction/infrastructure/createS3ObjectReader.js';
import { createBudgetRequeueRepository } from '@src/features/extraction/infrastructure/createBudgetRequeueRepository.js';
import { handleExtractDocumentJob } from '@src/jobs/handleExtractDocumentJob.js';
import { handleRecoverDeadExtractionJob } from '@src/jobs/handleRecoverDeadExtractionJob.js';
import { registerExtractDocumentJob } from '@src/jobs/registerExtractDocumentJob.js';
import { registerRecoverDeadExtractionJob } from '@src/jobs/registerRecoverDeadExtractionJob.js';
import { registerRequeueAwaitingBudgetJob } from '@src/jobs/registerRequeueAwaitingBudgetJob.js';
import { registerSweepOrphanObjectsJob } from '@src/jobs/registerSweepOrphanObjectsJob.js';
import { registerExecuteFamilyDeletionJob } from '@src/jobs/registerExecuteFamilyDeletionJob.js';
import { createFamilyDeletionRepository } from '@src/features/familyDeletion/infrastructure/createFamilyDeletionRepository.js';
import { registerPurgeProfileObjectsJob } from '@src/jobs/registerPurgeProfileObjectsJob.js';
import { registerPurgePendingObjectsJob } from '@src/jobs/registerPurgePendingObjectsJob.js';
import { createObjectPurgeRepository } from '@src/features/objectPurges/infrastructure/createObjectPurgeRepository.js';
import { createPurgeRepository } from '@src/features/purgeProfileObjects/infrastructure/createPurgeRepository.js';
import { createOrphanRepository } from '@src/features/orphanObjects/infrastructure/createOrphanRepository.js';
import { createOrphanStorage } from '@src/features/orphanObjects/infrastructure/createOrphanStorage.js';
import { createReminderRepository } from '@src/features/reminderGeneration/infrastructure/createReminderRepository.js';
import { createWebPushSender } from '@angia/web-push';
import { createDeliveryRepository } from '@src/features/reminderDelivery/infrastructure/createDeliveryRepository.js';
import { createReminderNotifier } from '@src/features/reminderDelivery/infrastructure/createReminderNotifier.js';
import { registerSendRemindersJob } from '@src/jobs/registerSendRemindersJob.js';
import { registerGenerateRemindersJob } from '@src/jobs/registerGenerateRemindersJob.js';
import { createAccountSessionStore } from '@src/features/idpSessionSync/infrastructure/createAccountSessionStore.js';
import { createAuthentikDirectory } from '@src/features/idpSessionSync/infrastructure/createAuthentikDirectory.js';
import {
  registerSyncIdpSessionsJob,
  unregisterSyncIdpSessionsJob,
} from '@src/jobs/registerSyncIdpSessionsJob.js';
import { createWorkerFamilyObjectKeyProvider } from '@src/shared/crypto/loadWorkerFamilyCrypto.js';
import { loadWorkerConfig, type WorkerConfig } from '@src/shared/config/loadWorkerConfig.js';
import { createPgBoss } from '@src/shared/queue/createPgBoss.js';
import { createS3Client } from '@src/shared/storage/createS3Client.js';
// Composition root: pg-boss role app, OCR/ngân sách, dọn dữ liệu, lời nhắc, IdP và giám sát đăng ký.
const config = loadWorkerConfig(process.env);
const logger = pino({ level: config.LOG_LEVEL, base: { service: 'angia-worker', stack: config.STACK } });
// BR-045/SPEC-033: trả về trạng thái job; dev thiếu token thì tắt/gỡ lịch cũ, sit/prod bắt buộc đủ biến.
async function registerIdpSessionSync(workerConfig: WorkerConfig, pool: pg.Pool): Promise<boolean> {
  const {
    AUTHENTIK_URL: baseUrl,
    AUTHENTIK_API_TOKEN: token,
    IDP_ACCESS_GROUP_NAME: accessGroupName,
  } = workerConfig;
  if (!baseUrl || !token || !accessGroupName) {
    await unregisterSyncIdpSessionsJob(boss);
    logger.info('Chưa cấu hình AUTHENTIK_API_TOKEN — tắt đồng bộ phiên với IdP');
    return false;
  }
  await registerSyncIdpSessionsJob(
    boss,
    { directory: createAuthentikDirectory({ baseUrl, token }), store: createAccountSessionStore(pool) },
    {
      accessGroupName,
      adminGroupName: workerConfig.ADMIN_GROUP_NAME,
      maxRevokes: workerConfig.IDP_SYNC_MAX_REVOKES,
      dryRun: workerConfig.IDP_SYNC_DRY_RUN,
      now: () => new Date(),
    },
    logger,
  );
  return true;
}
const pool = new pg.Pool({ connectionString: config.DATABASE_URL, max: 4, connectionTimeoutMillis: 5_000 });
// Client rảnh bị ngắt khi DB khởi động lại: phải bắt lỗi, nếu không tiến trình sẽ sập.
pool.on('error', (error) => logger.warn({ reason: error.message }, 'Kết nối PostgreSQL rảnh bị ngắt'));
const boss = createPgBoss(config.DATABASE_URL, logger);

try {
  await boss.start();
  const billing = createBillingRepository(pool);
  await billing.register(config.AI_BILLING_SOURCES_JSON);
  await registerSyncProviderBillingJob(
    boss,
    config.AI_BILLING_SOURCES_JSON,
    billing,
    createProviderBillingReader(),
    logger,
  );
  const billingSource = config.AI_BILLING_SOURCES_JSON.find(
    (source) => source.provider === 'openrouter' && source.apiKey === config.OPENROUTER_API_KEY?.trim(),
  );
  const s3 = createS3Client(config);
  const objectKeys = createWorkerFamilyObjectKeyProvider(pool, config.healthDataMasterKeys);
  const extraction = {
    repository: createExtractionRepository(pool, config.healthDataMasterKeys),
    budget: {
      defaultMonthlyCapUsd: config.AI_DEFAULT_MONTHLY_CAP_USD,
      defaultMonthlyScans: config.SCAN_QUOTA_DEFAULT_MONTHLY,
      now: () => new Date(),
    },
    extractor: createFakeExtractor(),
    ocrImages: createDocumentImageReader(createS3ObjectReader(s3, config.S3_BUCKET, objectKeys)),
  };
  const attempts = createExtractionAttempts(extraction, createAiRoutingReader(pool), {
    runMode: config.AI_RUN_MODE,
    openRouterBaseUrl: config.OPENROUTER_BASE_URL,
    openRouterApiKey: config.OPENROUTER_API_KEY,
    observeCharge: billingSource ? (charge) => billing.observe(billingSource, charge) : undefined,
    onBillingObservationError: (code) => logger.warn({ code }, 'Không thể ghi metadata phí OpenRouter'),
  });
  await registerExtractDocumentJob(boss, handleExtractDocumentJob(extraction, logger, attempts));
  await registerRecoverDeadExtractionJob(boss, handleRecoverDeadExtractionJob(extraction, logger));
  await registerRequeueAwaitingBudgetJob(
    boss,
    createBudgetRequeueRepository(pool, boss, config.healthDataMasterKeys),
    extraction.budget,
    logger,
  );
  await registerSanitizeDocumentImageJob(
    boss,
    handleSanitizeDocumentImageJob(
      {
        repository: createSanitizeRepository(pool, boss, config.healthDataMasterKeys),
        storage: createSanitizeStorage(s3, config.S3_BUCKET, objectKeys),
        images: createJpegSanitizer(),
        newId,
      },
      logger,
    ),
  );
  await registerPurgePendingObjectsJob(
    boss,
    {
      repository: createObjectPurgeRepository(pool),
      storage: createOrphanStorage(s3, config.S3_BUCKET),
    },
    logger,
  );
  await registerSweepOrphanObjectsJob(
    boss,
    {
      repository: createOrphanRepository(pool),
      storage: createOrphanStorage(s3, config.S3_BUCKET),
    },
    {
      graceHours: config.ORPHAN_OBJECT_GRACE_HOURS,
      maxDeletes: config.ORPHAN_OBJECT_MAX_DELETES,
      dryRun: config.ORPHAN_OBJECT_DRY_RUN,
      now: () => new Date(),
    },
    logger,
  );
  // Cùng adapter list/delete của quét mồ côi; key worker đã có quyền đọc bucket (d22).
  await registerPurgeProfileObjectsJob(
    boss,
    {
      repository: createPurgeRepository(pool),
      storage: createOrphanStorage(createS3Client(config), config.S3_BUCKET),
    },
    logger,
  );
  await registerCleanupDataExportsJob(
    boss,
    {
      repository: createCleanupDataExportsRepository(pool),
      storage: createCleanupDataExportsStorage(createS3Client(config), config.S3_BUCKET),
    },
    logger,
  );
  await registerPurgeDeletedUsernamesJob(
    boss,
    { repository: createDeletedUsernameCleanupRepository(pool) },
    logger,
  );
  await registerPurgeRateLimitBucketsJob(
    boss,
    { repository: createRateLimitCleanupRepository(pool) },
    logger,
  );
  await registerMonitorRegistrationsJob(
    boss,
    createRegistrationMonitorDependencies(pool, config.REGISTRATION_KUMA_PUSH_URL),
    logger,
  );
  await registerBuildDataExportJob(
    boss,
    {
      repository: createDataExportRepository(pool, config.healthDataMasterKeys),
      archive: createExportArchive(createS3Client(config), config.S3_BUCKET, config.healthDataMasterKeys),
      images: createExportImageReader(createS3Client(config), config.S3_BUCKET, objectKeys),
    },
    logger,
  );
  // SPEC-069: sau job vét hồ sơ để queue purge-profile-objects đã tồn tại khi job xoá nhà enqueue.
  await registerExecuteFamilyDeletionJob(boss, {
    repository: createFamilyDeletionRepository(pool, boss),
    storage: createOrphanStorage(createS3Client(config), config.S3_BUCKET),
    logger,
  });
  await registerGenerateRemindersJob(
    boss,
    createReminderRepository(pool, newId, config.healthDataMasterKeys),
    { now: () => new Date() },
    logger,
  );
  if (config.webPush)
    await registerSendRemindersJob(
      boss,
      createDeliveryRepository(pool, newId, config.healthDataMasterKeys),
      createReminderNotifier(createWebPushSender(config.webPush)),
      { now: () => new Date() },
      logger,
    );
  else logger.warn('Chưa cấu hình WEB_PUSH_*, không gửi lời nhắc');
  if (config.smtp) await registerSendTransactionalEmailJob(boss, createSmtpMailer(config.smtp), logger);
  else logger.warn('Chưa cấu hình SMTP_*, không gửi email giao dịch');
  const idpSyncEnabled = await registerIdpSessionSync(config, pool);
  logger.info(
    { aiRunMode: config.AI_RUN_MODE, aiRoutingSource: 'database', idpSyncEnabled },
    `Worker sẵn sàng — đã đăng ký job sanitize-document-image, extract-document, ngân sách AI, purge-pending-objects, execute-family-deletion, dọn object mồ côi, sinh lời nhắc${idpSyncEnabled ? ' và đồng bộ phiên IdP' : ''}`,
  );
} catch (error) {
  logger.error({ reason: (error as Error).message }, 'Worker không khởi động được');
  process.exitCode = 1;
  await boss.stop({ graceful: false }).catch(() => undefined);
  await pool.end();
}

const shutdown = (signal: string) => {
  logger.info({ signal }, 'Đang dừng worker');
  void boss
    .stop({ graceful: true })
    .finally(() => pool.end())
    .finally(() => process.exit(0));
};
process.once('SIGTERM', () => shutdown('SIGTERM'));
process.once('SIGINT', () => shutdown('SIGINT'));
