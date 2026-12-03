import { createHash } from 'node:crypto';
import {
  DeleteObjectCommand,
  GetObjectCommand,
  ListObjectsV2Command,
  PutObjectCommand,
  type S3Client,
} from '@aws-sdk/client-s3';

const ARCHIVE_MAGIC = Buffer.from('ANGIAS3B', 'ascii');

interface ArchiveEntryMeta {
  readonly key: string;
  readonly contentType: string;
  readonly byteLength: number;
  readonly sha256: string;
}

class ByteCursor {
  private buf: Buffer = Buffer.alloc(0);
  private done = false;
  private readonly it: AsyncIterator<Uint8Array>;

  constructor(input: AsyncIterable<Uint8Array>) {
    this.it = input[Symbol.asyncIterator]();
  }

  async readExact(bytes: number): Promise<Buffer> {
    while (this.buf.byteLength < bytes) {
      if (this.done) throw new Error('Tệp sao lưu S3 bị cắt cụt.');
      const step = await this.it.next();
      if (step.done) {
        this.done = true;
        throw new Error('Tệp sao lưu S3 kết thúc sớm.');
      }
      this.buf = Buffer.concat([this.buf, Buffer.from(step.value)]);
    }
    const out = this.buf.subarray(0, bytes);
    this.buf = this.buf.subarray(bytes);
    return out;
  }
}

async function writeFrame(output: NodeJS.WritableStream, chunk: Buffer): Promise<void> {
  await new Promise<void>((resolve, reject) => {
    const ok = output.write(chunk, (err) => {
      if (err) reject(err);
      else if (ok) resolve();
    });
    if (!ok) {
      output.once('drain', resolve);
    }
  });
}

async function listAllBucketKeys(s3: S3Client, bucket: string): Promise<string[]> {
  const keys: string[] = [];
  let token: string | undefined;
  do {
    const page = await s3.send(new ListObjectsV2Command({ Bucket: bucket, ContinuationToken: token }));
    for (const item of page.Contents ?? []) {
      if (item.Key) keys.push(item.Key);
    }
    token = page.IsTruncated ? page.NextContinuationToken : undefined;
  } while (token);
  return keys.sort();
}

async function readObjectBuffer(s3: S3Client, bucket: string, key: string) {
  const obj = await s3.send(new GetObjectCommand({ Bucket: bucket, Key: key }));
  const web = obj.Body as { transformToWebStream?: () => ReadableStream<Uint8Array> } | undefined;
  if (!web) throw new Error(`Object S3 ${key} không có nội dung.`);
  const chunks: Buffer[] = [];
  const iterable = web.transformToWebStream
    ? web.transformToWebStream()
    : (obj.Body as AsyncIterable<Uint8Array>);
  for await (const c of iterable) chunks.push(Buffer.from(c));
  return {
    body: Buffer.concat(chunks),
    contentType: obj.ContentType ?? 'application/octet-stream',
  };
}

// Xuất toàn bộ object + ContentType trong bucket ra luồng ANGIAS3B để pipe trực tiếp qua `age`.
export async function exportS3BucketArchive(
  s3: S3Client,
  bucket: string,
  output: NodeJS.WritableStream,
): Promise<{ objectsExported: number; totalBytes: number }> {
  await writeFrame(output, ARCHIVE_MAGIC);
  const keys = await listAllBucketKeys(s3, bucket);
  let totalBytes = 0;

  for (const key of keys) {
    const { body, contentType } = await readObjectBuffer(s3, bucket, key);
    const meta: ArchiveEntryMeta = {
      key,
      contentType,
      byteLength: body.byteLength,
      sha256: createHash('sha256').update(body).digest('hex'),
    };
    const metaBytes = Buffer.from(JSON.stringify(meta), 'utf8');
    const lenBuf = Buffer.alloc(4);
    lenBuf.writeUInt32BE(metaBytes.byteLength, 0);
    await writeFrame(output, lenBuf);
    await writeFrame(output, metaBytes);
    if (body.byteLength > 0) await writeFrame(output, body);
    totalBytes += body.byteLength;
  }
  await writeFrame(output, Buffer.alloc(4));
  return { objectsExported: keys.length, totalBytes };
}

// Khôi phục toàn bộ bucket từ luồng ANGIAS3B (chỉ dùng cho rollback offline đồng thời với pg_restore).
export async function restoreS3BucketArchive(
  s3: S3Client,
  bucket: string,
  input: AsyncIterable<Uint8Array>,
  opts?: { cleanExtra?: boolean },
): Promise<{ objectsRestored: number; extraObjectsDeleted: number }> {
  const reader = new ByteCursor(input);
  const magic = await reader.readExact(ARCHIVE_MAGIC.byteLength);
  if (!magic.equals(ARCHIVE_MAGIC)) throw new Error('Định dạng sao lưu S3 không hợp lệ.');

  const restoredKeys = new Set<string>();
  let objectsRestored = 0;
  for (;;) {
    const metaLen = (await reader.readExact(4)).readUInt32BE(0);
    if (metaLen === 0) break;
    const meta = JSON.parse((await reader.readExact(metaLen)).toString('utf8')) as ArchiveEntryMeta;
    const body = meta.byteLength > 0 ? await reader.readExact(meta.byteLength) : Buffer.alloc(0);
    const actualSha = createHash('sha256').update(body).digest('hex');
    if (actualSha !== meta.sha256) throw new Error(`Checksum S3 backup không khớp tại key: ${meta.key}`);
    await s3.send(
      new PutObjectCommand({
        Bucket: bucket,
        Key: meta.key,
        Body: body,
        ContentType: meta.contentType,
        ContentLength: body.byteLength,
      }),
    );
    restoredKeys.add(meta.key);
    objectsRestored += 1;
    body.fill(0);
  }

  let extraObjectsDeleted = 0;
  if (opts?.cleanExtra !== false) {
    for (const existing of await listAllBucketKeys(s3, bucket)) {
      if (restoredKeys.has(existing)) continue;
      await s3.send(new DeleteObjectCommand({ Bucket: bucket, Key: existing }));
      extraObjectsDeleted += 1;
    }
  }
  return { objectsRestored, extraObjectsDeleted };
}
