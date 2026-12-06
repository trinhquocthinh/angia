import { createHash } from 'node:crypto';
import { eq } from 'drizzle-orm';
import { documentObjectKey } from '../../apps/api/src/features/documents/domain/documentObjectKey.js';
import {
  extractions,
  labResults,
  prescriptions,
  sourceDocuments,
  uploadBatches,
} from '../../apps/api/src/shared/db/schema/index.js';
import { newId } from '../../apps/api/src/shared/db/schema/newId.js';
import type { FamilyScopedTx } from '../../apps/api/src/shared/db/withFamilyScope.js';
import { buildFakeDocuments, type FakeDocument } from './buildFakeDocuments.js';
import { renderFakeDocumentImage } from './renderFakeDocumentImage.js';
import type { FakeHealthSeedContext } from './seedFakeFamilyVitalsAndPain.js';
import type { SeedFakeImageUpload } from './withSeedFakeImages.js';

async function linkApprovedRecord(
  tx: FamilyScopedTx,
  ctx: FakeHealthSeedContext,
  profileId: string,
  documentId: string,
  sample: FakeDocument,
  index: number,
): Promise<void> {
  const source = { sourceDocumentId: documentId, manualWithoutSource: false };
  if (index === 0) {
    const [rx] = await tx
      .select({ id: prescriptions.id })
      .from(prescriptions)
      .where(eq(prescriptions.healthProfileId, profileId));
    if (!rx) throw new Error('Thiếu đơn thuốc mẫu để liên kết chứng từ.');
    await tx.update(prescriptions).set(source).where(eq(prescriptions.id, rx.id));
  } else if (index === 1) {
    await tx.update(labResults).set(source).where(eq(labResults.healthProfileId, profileId));
  } else if (sample.payload.type === 'prescription') {
    await tx.insert(prescriptions).values({
      ...source,
      familyId: ctx.familyId,
      healthProfileId: profileId,
      issuedDate: sample.date,
      revisitDate: sample.payload.revisitDate,
      facility: sample.payload.facility,
    });
  }
}

export async function seedFakeFamilyDocuments(
  tx: FamilyScopedTx,
  ctx: FakeHealthSeedContext,
  profileId: string,
  upload: SeedFakeImageUpload,
): Promise<void> {
  const [batch] = await tx
    .insert(uploadBatches)
    .values({
      familyId: ctx.familyId,
      healthProfileId: profileId,
      createdBy: ctx.ownerAccountId,
      createdAt: ctx.now,
    })
    .returning({ id: uploadBatches.id });
  for (const [index, sample] of buildFakeDocuments(ctx.today).entries()) {
    const id = newId();
    const imageKey = documentObjectKey({
      familyId: ctx.familyId,
      healthProfileId: profileId,
      documentId: id,
    });
    const bytes = await renderFakeDocumentImage(sample.imageLines);
    await upload(imageKey, bytes);
    await tx.insert(sourceDocuments).values({
      id,
      familyId: ctx.familyId,
      healthProfileId: profileId,
      batchId: batch!.id,
      type: sample.payload.type,
      status: sample.status,
      documentDate: sample.date,
      imageKey,
      imageSha256: createHash('sha256').update(bytes).digest('hex'),
      privacyApprovedBy: ctx.ownerAccountId,
      privacyApprovedAt: ctx.now,
      mimeType: 'image/jpeg',
      sizeBytes: bytes.length,
      createdAt: ctx.now,
    });
    await tx.insert(extractions).values({
      familyId: ctx.familyId,
      sourceDocumentId: id,
      provider: 'fake',
      model: 'seed-fake',
      payload: JSON.stringify(sample.payload),
      costUsd: '0',
      createdAt: ctx.now,
    });
    if (sample.status === 'approved') await linkApprovedRecord(tx, ctx, profileId, id, sample, index);
  }
}
