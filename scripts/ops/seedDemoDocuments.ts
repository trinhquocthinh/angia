import { createHash } from 'node:crypto';
import { ANGIAE01_CONTENT_TYPE, buildAngiae01ObjectAadPrefix, encryptBytesToAngiae01 } from '@angia/crypto';
import { documentObjectKey } from '../../apps/api/src/features/documents/domain/documentObjectKey.js';
import {
  extractions,
  labResults,
  prescriptions,
  sourceDocuments,
  uploadBatches,
} from '../../apps/api/src/shared/db/schema/index.js';
import { newId } from '../../apps/api/src/shared/db/schema/newId.js';
import { buildDemoDocuments } from './buildDemoDocuments.js';
import { renderFakeDocumentImage } from './renderFakeDocumentImage.js';
import type { SeedDemoContext } from './SeedDemoContext.js';

async function insertDocument(
  ctx: SeedDemoContext,
  batchId: string,
  sample: ReturnType<typeof buildDemoDocuments>[number],
) {
  const { familyId, profileId, envelope, now } = ctx;
  const id = newId();
  const imageKey = documentObjectKey({ familyId, healthProfileId: profileId, documentId: id });
  const plaintext = await renderFakeDocumentImage(sample.imageLines);
  const ciphertext = await encryptBytesToAngiae01(
    {
      dekVersion: envelope.activeVersion,
      key: envelope.activeSubkeys.objKey,
      aadPrefixBytes: buildAngiae01ObjectAadPrefix(familyId, imageKey),
    },
    plaintext,
  );
  await ctx.upload(imageKey, ciphertext, ANGIAE01_CONTENT_TYPE);
  await ctx.tx.insert(sourceDocuments).values({
    id,
    familyId,
    healthProfileId: profileId,
    batchId,
    type: sample.payload.type,
    status: sample.status,
    documentDate: sample.date,
    imageKey,
    imageSha256: envelope.sha256BlindIndex(
      'source_documents',
      'image_sha256',
      createHash('sha256').update(plaintext).digest('hex'),
    ),
    privacyApprovedBy: ctx.ownerAccountId,
    privacyApprovedAt: now,
    mimeType: 'image/jpeg',
    sizeBytes: plaintext.length,
    createdAt: now,
  });
  ctx.writer.counts.source_documents = (ctx.writer.counts.source_documents ?? 0) + 1;
  await ctx.writer.insert(extractions, {
    familyId,
    sourceDocumentId: id,
    provider: 'fake',
    model: 'seed-demo',
    payload: JSON.stringify(sample.payload),
    costUsd: '0',
    createdAt: now,
  });
  return id;
}

export async function seedDemoDocuments(ctx: SeedDemoContext): Promise<string> {
  const scope = { familyId: ctx.familyId, healthProfileId: ctx.profileId };
  const batchId = (await ctx.writer.insert(uploadBatches, {
    ...scope,
    createdBy: ctx.ownerAccountId,
    createdAt: ctx.now,
  }))!;
  let prescriptionId = '';
  for (const [index, sample] of buildDemoDocuments(ctx.today, ctx.timeline.length).entries()) {
    const documentId = await insertDocument(ctx, batchId, sample);
    if (sample.status !== 'approved') continue;
    const source = { ...scope, sourceDocumentId: documentId, manualWithoutSource: false };
    if (sample.payload.type === 'prescription') {
      const id = await ctx.writer.insert(prescriptions, {
        ...source,
        issuedDate: sample.payload.issuedDate!,
        revisitDate: sample.payload.revisitDate,
        facility: sample.payload.facility,
        diagnosis: sample.payload.diagnosis,
      });
      if (index === 0) prescriptionId = id!;
    } else if (sample.payload.type === 'lab_result') {
      for (const item of sample.payload.items) {
        await ctx.writer.insert(labResults, {
          ...source,
          resultDate: sample.payload.resultDate!,
          ...item,
          value: item.value!,
          testNameNormalized: '',
          facility: sample.payload.facility,
        });
      }
    }
  }
  return prescriptionId;
}
