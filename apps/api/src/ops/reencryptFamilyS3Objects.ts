import { createHash } from 'node:crypto';
import { Readable } from 'node:stream';
import {
  ANGIAE01_CONTENT_TYPE,
  ANGIAE01_HEADER_BYTES,
  ANGIAE01_MAGIC,
  buildAngiae01ObjectAadPrefix,
  decryptAngiae01StreamToBuffer,
  encryptBytesToAngiae01,
  EncryptionIntegrityError,
  extractFamilyIdFromObjectKey,
  parseAngiae01Header,
  type FamilyEnvelopeCrypto,
} from '@angia/crypto';
import { GetObjectCommand, ListObjectsV2Command, PutObjectCommand, type S3Client } from '@aws-sdk/client-s3';
import type pg from 'pg';
import { envelopeToObjectKeyProvider } from './keyAdminSession.js';
import { updateImmutableSourceDocHashes } from './transformFamilyTableRows.js';

interface DocRow {
  readonly id: string;
  readonly image_key: string;
  readonly image_sha256: string | null;
}

async function streamBodyToBuffer(body: unknown): Promise<Buffer> {
  if (!body) throw new Error('Object S3 không có nội dung.');
  const web = body as { transformToWebStream?: () => ReadableStream<Uint8Array> };
  const iterable = web.transformToWebStream
    ? web.transformToWebStream()
    : (body as AsyncIterable<Uint8Array>);
  const chunks: Uint8Array[] = [];
  for await (const chunk of iterable) chunks.push(Buffer.from(chunk));
  return Buffer.concat(chunks);
}

async function listFamilyKeys(s3: S3Client, bucket: string, familyId: string): Promise<string[]> {
  const keys: string[] = [];
  let token: string | undefined;
  do {
    const page = await s3.send(
      new ListObjectsV2Command({ Bucket: bucket, Prefix: `families/${familyId}/`, ContinuationToken: token }),
    );
    for (const item of page.Contents ?? []) {
      if (item.Key) keys.push(item.Key);
    }
    token = page.IsTruncated ? page.NextContinuationToken : undefined;
  } while (token);
  return keys;
}

function tryReadAngiae01Header(bytes: Buffer, contentType: string | undefined) {
  if (contentType !== ANGIAE01_CONTENT_TYPE || bytes.byteLength < ANGIAE01_HEADER_BYTES) return null;
  if (!bytes.subarray(0, ANGIAE01_MAGIC.byteLength).equals(ANGIAE01_MAGIC)) return null;
  try {
    return parseAngiae01Header(bytes.subarray(0, ANGIAE01_HEADER_BYTES));
  } catch {
    return null;
  }
}

async function decodePlainBytes(
  envelope: FamilyEnvelopeCrypto,
  key: string,
  bytes: Buffer,
  contentType: string | undefined,
): Promise<{ plaintext: Buffer; headerDekVersion: number | null }> {
  const header = tryReadAngiae01Header(bytes, contentType);
  if (!header) return { plaintext: Buffer.from(bytes), headerDekVersion: null };
  const subkeys = envelope.getSubkeys(header.dekVersion);
  if (!subkeys) {
    throw new EncryptionIntegrityError(`Thiếu khóa DEK v${header.dekVersion} để giải mã object ${key}.`);
  }
  const plaintext = await decryptAngiae01StreamToBuffer({
    source: Readable.from([bytes]),
    familyId: extractFamilyIdFromObjectKey(key),
    objectKey: key,
    keyProvider: envelopeToObjectKeyProvider(envelope),
  });
  return { plaintext, headerDekVersion: header.dekVersion };
}

async function processSingleS3Object(opts: {
  client: pg.Client;
  s3: S3Client;
  bucket: string;
  envelope: FamilyEnvelopeCrypto;
  key: string;
  doc: DocRow | undefined;
  reencryptToActive: boolean;
}): Promise<boolean> {
  const { envelope, key, doc } = opts;
  const obj = await opts.s3.send(new GetObjectCommand({ Bucket: opts.bucket, Key: key }));
  const rawBytes = await streamBodyToBuffer(obj.Body);
  try {
    const header = tryReadAngiae01Header(rawBytes, obj.ContentType);
    if (!opts.reencryptToActive && header && header.dekVersion >= 1) return false;

    const { plaintext, headerDekVersion } = await decodePlainBytes(envelope, key, rawBytes, obj.ContentType);
    let uploaded = false;
    try {
      const shaHex = createHash('sha256').update(plaintext).digest('hex');
      if (headerDekVersion !== envelope.activeVersion) {
        const encrypted = encryptBytesToAngiae01(
          {
            dekVersion: envelope.activeVersion,
            key: envelope.activeSubkeys.objKey,
            aadPrefixBytes: buildAngiae01ObjectAadPrefix(envelope.familyId, key),
          },
          plaintext,
        );
        await opts.s3.send(
          new PutObjectCommand({
            Bucket: opts.bucket,
            Key: key,
            Body: encrypted,
            ContentType: ANGIAE01_CONTENT_TYPE,
            ContentLength: encrypted.byteLength,
          }),
        );
        uploaded = true;
      }
      if (doc && doc.image_sha256 !== null) {
        const nextHmac = envelope.sha256BlindIndex('source_documents', 'image_sha256', shaHex);
        if (doc.image_sha256 !== nextHmac) {
          await updateImmutableSourceDocHashes(opts.client, [{ id: doc.id, imageSha256: nextHmac }]);
        }
      }
    } finally {
      plaintext.fill(0);
    }
    return uploaded;
  } finally {
    rawBytes.fill(0);
  }
}

export async function reencryptFamilyS3Objects(opts: {
  client: pg.Client;
  s3: S3Client;
  bucket: string;
  envelope: FamilyEnvelopeCrypto;
  reencryptToActive: boolean;
}): Promise<number> {
  const { rows: docs } = await opts.client.query<DocRow>(
    `SELECT id, image_key, image_sha256 FROM source_documents WHERE family_id = $1 AND image_key IS NOT NULL`,
    [opts.envelope.familyId],
  );
  const docByKey = new Map(docs.map((d) => [d.image_key, d]));
  const allKeys = new Set([
    ...docByKey.keys(),
    ...(await listFamilyKeys(opts.s3, opts.bucket, opts.envelope.familyId)),
  ]);
  let uploadedCount = 0;
  for (const key of allKeys) {
    if (await processSingleS3Object({ ...opts, key, doc: docByKey.get(key) })) {
      uploadedCount += 1;
    }
  }
  return uploadedCount;
}
