import type { HealthMasterKeyRing } from '@angia/crypto';
import type pg from 'pg';
import { v7 as newId } from 'uuid';
import { loadWorkerFamilyCrypto } from '@src/shared/crypto/loadWorkerFamilyCrypto.js';
import type { ExtractionStore } from '../application/ports.js';
import type { DocumentToExtract } from '../domain/ExtractionDocument.js';
import { createBudgetLedger } from './createBudgetLedger.js';
import { hasLiveExtractionJob } from './hasLiveExtractionJob.js';

type SavedExtraction = Parameters<ExtractionStore['savePendingReview']>[1];

async function findExtractingDocument(
  client: pg.PoolClient,
  familyId: string,
  id: string,
): Promise<DocumentToExtract | null> {
  await client.query(
    `SELECT 1 FROM health_profiles WHERE family_id = $2
       AND id = (SELECT health_profile_id FROM source_documents WHERE id = $1 AND family_id = $2) FOR SHARE`,
    [id, familyId],
  );
  return (
    (
      await client.query<DocumentToExtract>(
        `SELECT d.id, d.status, d.type AS "declaredType", d.image_key AS "imageKey", d.image_sha256 AS "imageSha256",
       d.privacy_approved_by AS "privacyApprovedBy", d.privacy_approved_at AS "privacyApprovedAt",
       COALESCE(p.consent_status = 'confirmed', false) AS "profileConsentConfirmed"
       FROM source_documents d LEFT JOIN health_profiles p ON p.id = d.health_profile_id AND p.family_id = d.family_id
       WHERE d.id = $1 AND d.family_id = $2 FOR UPDATE OF d`,
        [id, familyId],
      )
    ).rows[0] ?? null
  );
}

async function saveEncryptedExtraction(
  client: pg.PoolClient,
  familyId: string,
  masterKeys: HealthMasterKeyRing,
  id: string,
  extraction: SavedExtraction,
): Promise<void> {
  const updated = await client.query(
    `UPDATE source_documents SET status = 'pending_review', type = $1
     WHERE id = $2 AND family_id = $3 AND status = 'extracting'`,
    [extraction.type, id, familyId],
  );
  if (updated.rowCount !== 1) return;
  const extractionId = newId();
  const crypto = await loadWorkerFamilyCrypto(client, masterKeys, familyId);
  const payload = crypto.sealJson(
    { familyId, ownerId: id, table: 'extractions', rowId: extractionId, column: 'payload' },
    extraction.payload,
  );
  await client.query(
    `INSERT INTO extractions (id, family_id, source_document_id, provider, model, payload, cost_usd)
     VALUES ($1, $2, $3, $4, $5, $6, $7)`,
    [extractionId, familyId, id, extraction.provider, extraction.model, payload, extraction.costUsd],
  );
}

// Chạy trong transaction đã SET LOCAL app.family_id; điều kiện family_id bổ sung phòng thủ theo chiều sâu.
// Chuyển trạng thái chỉ áp dụng từ `extracting` (FSM BR §3.1) để job trùng không ghi đè kết quả.
export function createExtractionStore(
  client: pg.PoolClient,
  familyId: string,
  masterKeys: HealthMasterKeyRing,
  now: () => Date = () => new Date(),
): ExtractionStore {
  const transition = async (id: string, status: string, from: string[]) => {
    await client.query(
      `UPDATE source_documents SET status = $1 WHERE id = $2 AND family_id = $3 AND status = ANY($4::text[])`,
      [status, id, familyId, from],
    );
  };
  return {
    ...createBudgetLedger(client, familyId, now),
    computeImageDigest: async (sha256Hex, storedDigest) => {
      const crypto = await loadWorkerFamilyCrypto(client, masterKeys, familyId);
      if (
        storedDigest &&
        crypto.verifySha256BlindIndex('source_documents', 'image_sha256', sha256Hex, storedDigest)
      ) {
        return storedDigest;
      }
      return crypto.sha256BlindIndex('source_documents', 'image_sha256', sha256Hex);
    },
    hasLiveExtractionJob: (id) => hasLiveExtractionJob(client, familyId, id),
    findDocument: (id) => findExtractingDocument(client, familyId, id),
    markExtracting: (id) => transition(id, 'extracting', ['extracting']),
    markManualEntry: (id) => transition(id, 'manual_entry', ['uploaded', 'extracting']),
    markAwaitingBudget: (id) => transition(id, 'awaiting_budget', ['extracting']),
    savePendingReview: (id, extraction) =>
      saveEncryptedExtraction(client, familyId, masterKeys, id, extraction),
  };
}
