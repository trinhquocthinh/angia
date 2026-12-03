import {
  ANGIAE01_CONTENT_TYPE,
  ANGIAE01_EXPORT_DEK_VERSION,
  ANGIAE01_HEADER_BYTES,
  ANGIAE01_MAGIC,
  ANGIAE01_TAG_BYTES,
  parseAngiae01Header,
} from '@angia/crypto';
import {
  AbortMultipartUploadCommand,
  DeleteObjectCommand,
  GetObjectCommand,
  ListMultipartUploadsCommand,
  ListObjectsV2Command,
  type S3Client,
} from '@aws-sdk/client-s3';

export interface S3BucketAuditResult {
  readonly totalScanned: number;
  readonly unencryptedObjects: number;
  readonly orphanObjects: readonly string[];
  readonly abortedMultipartUploads: number;
}

async function readHeadBytes(body: unknown): Promise<Buffer> {
  if (!body) return Buffer.alloc(0);
  const web = body as { transformToWebStream?: () => ReadableStream<Uint8Array> };
  const iterable = web.transformToWebStream
    ? web.transformToWebStream()
    : (body as AsyncIterable<Uint8Array>);
  const chunks: Buffer[] = [];
  let total = 0;
  for await (const chunk of iterable) {
    const buf = Buffer.from(chunk);
    chunks.push(buf);
    total += buf.byteLength;
    if (total >= ANGIAE01_HEADER_BYTES) break;
  }
  return Buffer.concat(chunks);
}

async function abortAllIncompleteMultiparts(s3: S3Client, bucket: string): Promise<number> {
  let aborted = 0;
  let keyMarker: string | undefined;
  let uploadIdMarker: string | undefined;
  do {
    const page = await s3.send(
      new ListMultipartUploadsCommand({
        Bucket: bucket,
        KeyMarker: keyMarker,
        UploadIdMarker: uploadIdMarker,
      }),
    );
    for (const upload of page.Uploads ?? []) {
      if (!upload.Key || !upload.UploadId) continue;
      await s3.send(
        new AbortMultipartUploadCommand({ Bucket: bucket, Key: upload.Key, UploadId: upload.UploadId }),
      );
      aborted += 1;
    }
    keyMarker = page.IsTruncated ? page.NextKeyMarker : undefined;
    uploadIdMarker = page.IsTruncated ? page.NextUploadIdMarker : undefined;
  } while (keyMarker);
  return aborted;
}

function isExpectedVersion(
  key: string,
  dekVersion: number,
  expectedDocs: ReadonlyMap<string, ReadonlySet<number>>,
  expectedExports: ReadonlySet<string>,
): boolean {
  if (expectedExports.has(key)) return dekVersion === ANGIAE01_EXPORT_DEK_VERSION;
  const slashIdx = key.indexOf('/', 'families/'.length);
  if (!key.startsWith('families/') || slashIdx < 0) return false;
  const familyId = key.slice('families/'.length, slashIdx);
  return expectedDocs.get(familyId)?.has(dekVersion) ?? false;
}

async function isObjectEncryptedValid(opts: {
  s3: S3Client;
  bucket: string;
  key: string;
  objectSize: number;
  referencedExportKeys: ReadonlySet<string>;
  usableDekVersionsByFamily: ReadonlyMap<string, ReadonlySet<number>>;
}): Promise<boolean> {
  const minBytes = ANGIAE01_HEADER_BYTES + ANGIAE01_TAG_BYTES;
  if (opts.objectSize < minBytes) return false;
  const obj = await opts.s3.send(
    new GetObjectCommand({ Bucket: opts.bucket, Key: opts.key, Range: `bytes=0-${minBytes - 1}` }),
  );
  let head: Buffer;
  try {
    head = await readHeadBytes(obj.Body);
  } finally {
    (obj.Body as { destroy?: () => void } | undefined)?.destroy?.();
  }
  if (
    obj.ContentType !== ANGIAE01_CONTENT_TYPE ||
    head.byteLength < ANGIAE01_HEADER_BYTES ||
    !head.subarray(0, 8).equals(ANGIAE01_MAGIC)
  ) {
    return false;
  }
  try {
    const parsed = parseAngiae01Header(head.subarray(0, ANGIAE01_HEADER_BYTES));
    return isExpectedVersion(
      opts.key,
      parsed.dekVersion,
      opts.usableDekVersionsByFamily,
      opts.referencedExportKeys,
    );
  } catch {
    return false;
  }
}

export async function verifyS3BucketEncryption(opts: {
  s3: S3Client;
  bucket: string;
  referencedDocKeys: ReadonlySet<string>;
  referencedExportKeys: ReadonlySet<string>;
  usableDekVersionsByFamily: ReadonlyMap<string, ReadonlySet<number>>;
  purgeOrphans: boolean;
}): Promise<S3BucketAuditResult> {
  const abortedMultipartUploads = await abortAllIncompleteMultiparts(opts.s3, opts.bucket);
  let totalScanned = 0;
  let unencryptedObjects = 0;
  const orphanObjects: string[] = [];
  let token: string | undefined;

  do {
    const page = await opts.s3.send(
      new ListObjectsV2Command({ Bucket: opts.bucket, ContinuationToken: token }),
    );
    for (const item of page.Contents ?? []) {
      if (!item.Key) continue;
      totalScanned += 1;
      const isReferenced = opts.referencedDocKeys.has(item.Key) || opts.referencedExportKeys.has(item.Key);
      if (!isReferenced) {
        if (opts.purgeOrphans)
          await opts.s3.send(new DeleteObjectCommand({ Bucket: opts.bucket, Key: item.Key }));
        else orphanObjects.push(item.Key);
        continue;
      }
      if (!(await isObjectEncryptedValid({ ...opts, key: item.Key, objectSize: item.Size ?? 0 }))) {
        unencryptedObjects += 1;
      }
    }
    token = page.IsTruncated ? page.NextContinuationToken : undefined;
  } while (token);

  return { totalScanned, unencryptedObjects, orphanObjects, abortedMultipartUploads };
}
