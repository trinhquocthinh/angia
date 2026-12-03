import {
  ANGIAE01_CONTENT_TYPE,
  ANGIAE01_HEADER_BYTES,
  ANGIAE01_TAG_BYTES,
  decryptAngiae01StreamChunks,
  extractFamilyIdFromObjectKey,
  openAngiae01ExportWebReadStream,
  unwrapExportDek,
  type FamilyEnvelopeCrypto,
  type HealthMasterKeyRing,
} from '@angia/crypto';
import { GetObjectCommand, type S3Client } from '@aws-sdk/client-s3';
import { envelopeToObjectKeyProvider } from './keyAdminSession.js';

export interface ReadyExportVerifyMeta {
  readonly id: string;
  readonly kekId: string;
  readonly wrappedKey: Buffer;
}

function bodyToAsyncIterable(body: unknown): AsyncIterable<Uint8Array> | null {
  if (!body) return null;
  const web = body as { transformToWebStream?: () => ReadableStream<Uint8Array> };
  return web.transformToWebStream ? web.transformToWebStream() : (body as AsyncIterable<Uint8Array>);
}

async function verifyExportObjectStream(
  source: AsyncIterable<Uint8Array>,
  key: string,
  meta: ReadyExportVerifyMeta,
  masterKeys: HealthMasterKeyRing,
): Promise<boolean> {
  const exportKey = unwrapExportDek(masterKeys, {
    exportId: meta.id,
    kekId: meta.kekId,
    wrappedKey: meta.wrappedKey,
  });
  try {
    const plainStream = await openAngiae01ExportWebReadStream({
      source,
      exportId: meta.id,
      objectKey: key,
      key: exportKey,
    });
    const reader = plainStream.getReader();
    try {
      while (true) {
        const step = await reader.read();
        if (step.done) break;
        step.value.fill(0);
      }
      return true;
    } catch {
      await reader.cancel().catch(() => {});
      return false;
    }
  } finally {
    exportKey.export().fill(0);
  }
}

async function verifyDocumentObjectStream(
  source: AsyncIterable<Uint8Array>,
  key: string,
  envelopes: ReadonlyMap<string, FamilyEnvelopeCrypto>,
): Promise<boolean> {
  const familyId = extractFamilyIdFromObjectKey(key);
  const envelope = envelopes.get(familyId);
  if (!envelope) return false;
  for await (const chunk of decryptAngiae01StreamChunks({
    source,
    familyId,
    objectKey: key,
    keyProvider: envelopeToObjectKeyProvider(envelope),
  })) {
    chunk.fill(0);
  }
  return true;
}

// Đọc và xác thực toàn luồng ANGIAE01 (GCM tag mọi chunk + cờ EOF + AAD) theo RAM hằng số 64 KiB.
export async function isReferencedS3ObjectValid(opts: {
  s3: S3Client;
  bucket: string;
  key: string;
  objectSize: number;
  masterKeys: HealthMasterKeyRing;
  envelopes: ReadonlyMap<string, FamilyEnvelopeCrypto>;
  readyExportsByKey: ReadonlyMap<string, ReadyExportVerifyMeta>;
}): Promise<boolean> {
  if (opts.objectSize < ANGIAE01_HEADER_BYTES + ANGIAE01_TAG_BYTES) return false;
  const obj = await opts.s3.send(new GetObjectCommand({ Bucket: opts.bucket, Key: opts.key }));
  try {
    if (obj.ContentType !== ANGIAE01_CONTENT_TYPE) return false;
    const source = bodyToAsyncIterable(obj.Body);
    if (!source) return false;
    const exportMeta = opts.readyExportsByKey.get(opts.key);
    if (exportMeta) {
      return await verifyExportObjectStream(source, opts.key, exportMeta, opts.masterKeys);
    }
    return await verifyDocumentObjectStream(source, opts.key, opts.envelopes);
  } catch {
    return false;
  } finally {
    (obj.Body as { destroy?: () => void } | undefined)?.destroy?.();
  }
}
