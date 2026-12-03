import { createHash, randomUUID } from 'node:crypto';
import { ANGIAE01_CONTENT_TYPE, buildAngiae01ObjectAadPrefix, encryptBytesToAngiae01 } from '@angia/crypto';
import { loadTestFamilyCrypto } from './seedFamilyCryptoHelpers.js';
import type { ProfileTestApp } from './startProfileTestApp.js';

export const PENDING_JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]);

interface Owner {
  familyId: string;
  profileId: string;
  accountId: string;
}

// Chứng từ như vừa qua worker: pending_review + bản trích xuất + ảnh đã che trong S3 giả (chèn bằng role owner).
// Loại chứng từ lấy theo `payload.type` (mặc định số đo máy).
export async function seedPendingDocument(t: ProfileTestApp, owner: Owner, payload: object) {
  const type = 'type' in payload && typeof payload.type === 'string' ? payload.type : 'device_reading';
  const batchId = randomUUID();
  const documentId = randomUUID();
  const extractionId = randomUUID();
  const { familyId, profileId } = owner;
  const key = `families/${familyId}/profiles/${profileId}/documents/${documentId}/images/image.jpg`;
  const crypto = await loadTestFamilyCrypto(t.owner, familyId, t.masterKeys);
  const shaHex = createHash('sha256').update(PENDING_JPEG).digest('hex');
  const hmac = crypto.sha256BlindIndex('source_documents', 'image_sha256', shaHex);
  const encPayload = crypto.sealJson(
    { familyId, ownerId: documentId, table: 'extractions', rowId: extractionId, column: 'payload' },
    payload,
  );
  await t.owner.query(
    'INSERT INTO upload_batches(id,family_id,health_profile_id,created_by) VALUES ($1,$2,$3,$4)',
    [batchId, familyId, profileId, owner.accountId],
  );
  await t.owner.query(
    `INSERT INTO source_documents(id,family_id,health_profile_id,batch_id,type,status,image_key,image_sha256,mime_type,size_bytes)
     VALUES ($1,$2,$3,$4,$5,'pending_review',$6,$8,'image/jpeg',$7)`,
    [documentId, familyId, profileId, batchId, type, key, PENDING_JPEG.length, hmac],
  );
  await t.owner.query(
    `INSERT INTO extractions(id,family_id,source_document_id,provider,model,payload,cost_usd)
     VALUES ($1,$2,$3,'fake','fake',$4,0)`,
    [extractionId, familyId, documentId, encPayload],
  );
  const stored = t.encryptObjects
    ? {
        body: new Uint8Array(
          encryptBytesToAngiae01(
            {
              dekVersion: crypto.activeVersion,
              key: crypto.activeSubkeys.objKey,
              aadPrefixBytes: buildAngiae01ObjectAadPrefix(familyId, key),
            },
            PENDING_JPEG,
          ),
        ),
        contentType: ANGIAE01_CONTENT_TYPE,
      }
    : { body: PENDING_JPEG, contentType: 'image/jpeg' };
  t.objects.set(key, stored);
  return { documentId, key };
}
