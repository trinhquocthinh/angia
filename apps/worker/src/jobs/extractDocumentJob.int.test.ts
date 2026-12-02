import { seedOcrGate } from '@src/shared/test/seedOcrGate.js';
import { createHash, randomUUID } from 'node:crypto';
import { APPROVED_OCR_BYTES, seedExtractingDocument } from '@src/shared/test/seedExtractingDocument.js';
import { loadWorkerTestCrypto, TEST_WORKER_MASTER_KEYS } from '@src/shared/test/workerTestMasterKeys.js';
import { fileURLToPath } from 'node:url';
import { EXTRACT_DOCUMENT_QUEUE } from '@angia/contracts';
import { PostgreSqlContainer, type StartedPostgreSqlContainer } from '@testcontainers/postgresql';
import { drizzle } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import pg from 'pg';
import type { PgBoss } from 'pg-boss';
import { pino } from 'pino';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { ExtractionDependencies } from '@src/features/extraction/application/ports.js';
import { createExtractionRepository } from '@src/features/extraction/infrastructure/createExtractionRepository.js';
import { createExtractionStore } from '@src/features/extraction/infrastructure/createExtractionStore.js';
import { createFakeExtractor } from '@src/features/extraction/infrastructure/createFakeExtractor.js';
import { createPgBoss } from '@src/shared/queue/createPgBoss.js';
import { handleExtractDocumentJob } from './handleExtractDocumentJob.js';
import { registerExtractDocumentJob } from './registerExtractDocumentJob.js';

// Migration SQL thuộc apps/api (role owner chạy ở container angia-migrate); test chỉ đọc thư mục.
const MIGRATIONS = fileURLToPath(new URL('../../../api/drizzle', import.meta.url));
const OWNER = 'angia_wtest';
const APP = 'angia_wtest_app';
const logger = pino({ level: 'silent' });

describe('Worker extract-document trên PostgreSQL thật (E2-S5-T2, Nợ #11)', () => {
  let container: StartedPostgreSqlContainer;
  let owner: pg.Client;
  let pool: pg.Pool;
  let boss: PgBoss;
  const deps = (): ExtractionDependencies => ({
    repository: createExtractionRepository(pool, TEST_WORKER_MASTER_KEYS),
    budget: {
      defaultMonthlyCapUsd: 5,
      defaultMonthlyScans: 0,
      now: () => new Date(),
    },
    extractor: createFakeExtractor(),
    ocrImages: {
      get: async () => ({
        bytes: Uint8Array.from(APPROVED_OCR_BYTES),
        mimeType: 'image/jpeg',
        sha256: createHash('sha256').update(APPROVED_OCR_BYTES).digest('hex'),
      }),
    },
  });

  beforeAll(async () => {
    container = await new PostgreSqlContainer('postgres:16-alpine')
      .withDatabase('angia_wtest')
      .withUsername(OWNER)
      .withPassword(OWNER)
      .start();
    owner = new pg.Client({ connectionString: container.getConnectionUri() });
    await owner.connect();
    await owner.query(`
      CREATE ROLE ${APP} LOGIN PASSWORD '${APP}' NOBYPASSRLS;
      GRANT USAGE ON SCHEMA public TO ${APP};
      ALTER DEFAULT PRIVILEGES FOR ROLE ${OWNER} IN SCHEMA public
        GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO ${APP};`);
    await migrate(drizzle(owner), { migrationsFolder: MIGRATIONS });
    const appUrl = new URL(container.getConnectionUri());
    appUrl.username = APP;
    appUrl.password = APP;
    pool = new pg.Pool({ connectionString: appUrl.toString() });
    boss = createPgBoss(appUrl.toString(), logger);
    await boss.start();
  });

  afterAll(async () => {
    await boss?.stop({ graceful: false });
    await pool?.end();
    await owner?.end();
    await container?.stop();
  });

  const seedDocument = async (declaredType: string | null = null, approved = true) => {
    const doc = await seedExtractingDocument(owner, declaredType, approved);
    await seedOcrGate(owner, doc.familyId, new Date());
    return doc;
  };
  const documentState = async (documentId: string) =>
    (
      await owner.query(
        `SELECT d.status, d.type, count(e.id)::int AS extractions FROM source_documents d
         LEFT JOIN extractions e ON e.source_document_id = d.id WHERE d.id = $1 GROUP BY d.id`,
        [documentId],
      )
    ).rows[0];

  it('role app khởi động pg-boss với migrate:false; job gửi qua hàng đợi → pending_review + Extraction', async () => {
    const { familyId, documentId } = await seedDocument();
    await registerExtractDocumentJob(boss, handleExtractDocumentJob(deps(), logger));
    const jobId = await boss.send(EXTRACT_DOCUMENT_QUEUE, { documentId, familyId });
    await expect
      .poll(() => documentState(documentId), { timeout: 15_000, interval: 250 })
      .toEqual({
        status: 'pending_review',
        type: 'prescription',
        extractions: 1,
      });
    const extraction = await owner.query(
      'SELECT id, family_id, source_document_id, provider, payload FROM extractions',
    );
    expect(extraction.rows[0]).toMatchObject({ family_id: familyId, provider: 'fake' });
    expect(extraction.rows[0].payload).toMatch(/^enc1\.1\./);
    const familyCrypto = await loadWorkerTestCrypto(owner, familyId);
    const decryptedPayload = familyCrypto.openJson(
      {
        familyId,
        ownerId: extraction.rows[0].source_document_id as string,
        table: 'extractions',
        rowId: extraction.rows[0].id as string,
        column: 'payload',
      },
      extraction.rows[0].payload as string,
    ) as { items: { name: string }[] };
    expect(decryptedPayload.items[0]!.name).toBe('Amlodipin');
    // TC-095: outcome nằm ở output của job để `yarn ops:ocr-latency` tách chứng từ có bản trích xuất.
    await expect
      .poll(async () => (await boss.getJobById(EXTRACT_DOCUMENT_QUEUE, jobId ?? ''))?.output, {
        timeout: 5_000,
        interval: 100,
      })
      .toMatchObject({ status: 'pending_review' });
  });

  it('SPEC-006: familyId của job không khớp chứng từ → RLS che, bỏ qua, chứng từ giữ extracting', async () => {
    const { documentId } = await seedDocument();
    const other = await seedDocument();
    const handler = handleExtractDocumentJob(deps(), logger);
    const outcome = await handler({
      id: 'j',
      data: { documentId, familyId: other.familyId },
      retryCount: 0,
      retryLimit: 2,
    });
    expect(outcome).toEqual({ status: 'skipped' });
    expect(await documentState(documentId)).toMatchObject({ status: 'extracting', extractions: 0 });
  });

  it('khai lab_result nhưng AI trả đơn thuốc → manual_entry, không tạo Extraction', async () => {
    const { familyId, documentId } = await seedDocument('lab_result');
    const handler = handleExtractDocumentJob(deps(), logger);
    await handler({ id: 'j', data: { documentId, familyId }, retryCount: 0, retryLimit: 2 });
    expect(await documentState(documentId)).toEqual({
      status: 'manual_entry',
      type: 'lab_result',
      extractions: 0,
    });
  });
  it('TC-381: hồ sơ withdrawn → join trả false, chứng từ sang manual_entry, không Extraction, không giữ ngân sách', async () => {
    const { familyId, documentId } = await seedDocument();
    await owner.query(
      `UPDATE health_profiles SET consent_status='withdrawn', consent_withdrawn_at=now() WHERE family_id=$1`,
      [familyId],
    );
    const handler = handleExtractDocumentJob(deps(), logger);
    const outcome = await handler({ id: 'j', data: { documentId, familyId }, retryCount: 0, retryLimit: 2 });
    expect(outcome).toEqual({ status: 'manual_entry', reason: 'consent_required', costUsd: 0 });
    expect(await documentState(documentId)).toMatchObject({ status: 'manual_entry', extractions: 0 });
    const reservations = await owner.query(
      'SELECT 1 FROM extraction_reservations WHERE source_document_id=$1',
      [documentId],
    );
    expect(reservations.rowCount).toBe(0);
  });
  it('TC-391: findDocument chờ khóa hồ sơ đang giữ bởi lệnh rút đồng thuận (FOR SHARE hồ sơ)', async () => {
    const { familyId, documentId } = await seedDocument();
    await owner.query('BEGIN');
    try {
      await owner.query('SELECT 1 FROM health_profiles WHERE family_id=$1 FOR UPDATE', [familyId]);
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        await client.query(`SELECT set_config('app.family_id', $1, true)`, [familyId]);
        await client.query(`SET LOCAL lock_timeout = '300ms'`);
        await expect(
          createExtractionStore(client, familyId, TEST_WORKER_MASTER_KEYS).findDocument(documentId),
        ).rejects.toMatchObject({
          code: '55P03',
        });
      } finally {
        await client.query('ROLLBACK').catch(() => undefined);
        client.release();
      }
    } finally {
      await owner.query('ROLLBACK');
    }
  });
  it('TC-420: OCR đến trước sanitize → skipped, giữ uploaded và ảnh tạm không có hash', async () => {
    const own = await seedDocument();
    const documentId = randomUUID();
    const imageKey = `families/${own.familyId}/profiles/profile/documents/${documentId}/upload.jpg`;
    await owner.query(
      `INSERT INTO source_documents (id, family_id, health_profile_id, batch_id, status, image_key,
        mime_type, size_bytes, privacy_approved_by, privacy_approved_at)
       SELECT $1, family_id, health_profile_id, batch_id, 'uploaded', $2,
         'image/jpeg', 3, privacy_approved_by, privacy_approved_at FROM source_documents WHERE id=$3`,
      [documentId, imageKey, own.documentId],
    );
    const d = deps();
    d.ocrImages.get = async () => {
      throw new Error('Không được đọc ảnh chưa sanitize');
    };
    d.extractor.extract = async () => {
      throw new Error('Không được gọi AI trước sanitize');
    };
    expect(
      await handleExtractDocumentJob(
        d,
        logger,
      )({
        id: 'early',
        data: { documentId, familyId: own.familyId },
        retryCount: 0,
        retryLimit: 2,
      }),
    ).toEqual({ status: 'skipped' });
    expect(
      (
        await owner.query('SELECT status,image_key,image_sha256 FROM source_documents WHERE id=$1', [
          documentId,
        ])
      ).rows[0],
    ).toEqual({ status: 'uploaded', image_key: imageKey, image_sha256: null });
  });

  it('TC-157: job OCR cũ thiếu xác nhận → manual_entry, không tạo Extraction', async () => {
    const own = await seedDocument(null, false);
    expect(
      await handleExtractDocumentJob(
        deps(),
        logger,
      )({ id: 'legacy', data: own, retryCount: 0, retryLimit: 2 }),
    ).toMatchObject({ status: 'manual_entry', reason: 'privacy_required', costUsd: 0 });
    expect(await documentState(own.documentId)).toMatchObject({ status: 'manual_entry', extractions: 0 });
  });
});
