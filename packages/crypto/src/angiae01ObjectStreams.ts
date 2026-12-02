import { Readable } from 'node:stream';
import { createAngiae01DecryptStream } from './angiae01DecryptStream.js';
import {
  ANGIAE01_HEADER_BYTES,
  buildAngiae01ObjectAadPrefix,
  parseAngiae01Header,
  type FamilyObjectKeyProvider,
} from './angiae01Format.js';
import { EncryptionIntegrityError } from './errors.js';

export interface DecryptObjectStreamParams {
  readonly source: Readable | AsyncIterable<Uint8Array>;
  readonly familyId: string;
  readonly objectKey: string;
  readonly keyProvider: FamilyObjectKeyProvider;
  readonly maxPlaintextBytes?: number;
}

function destroySource(source: Readable | AsyncIterable<Uint8Array>, err?: Error): void {
  if (source instanceof Readable && !source.destroyed) {
    source.destroy(err);
  }
}

async function prepareDecryption(params: DecryptObjectStreamParams): Promise<Readable> {
  const iterator = params.source[Symbol.asyncIterator]();
  const headerChunks: Buffer[] = [];
  let headerBytes = 0;
  try {
    while (headerBytes < ANGIAE01_HEADER_BYTES) {
      const step = await iterator.next();
      if (step.done) throw new EncryptionIntegrityError('Object S3 ngắn hơn header ANGIAE01 (26B).');
      headerChunks.push(Buffer.from(step.value));
      headerBytes += step.value.byteLength;
    }
    const combined = Buffer.concat(headerChunks);
    const header = parseAngiae01Header(combined.subarray(0, ANGIAE01_HEADER_BYTES));
    const remainder = combined.subarray(ANGIAE01_HEADER_BYTES);
    const key = await params.keyProvider.getObjectKeyByVersion(params.familyId, header.dekVersion);
    const decryptTransform = createAngiae01DecryptStream({
      key,
      aadPrefixBytes: buildAngiae01ObjectAadPrefix(params.familyId, params.objectKey),
      preParsedHeader: header,
      ...(params.maxPlaintextBytes !== undefined ? { maxPlaintextBytes: params.maxPlaintextBytes } : {}),
    });
    async function* replayAndContinue(): AsyncGenerator<Uint8Array> {
      try {
        if (remainder.byteLength > 0) yield remainder;
        while (true) {
          const next = await iterator.next();
          if (next.done) break;
          yield next.value;
        }
      } finally {
        if (typeof iterator.return === 'function') await iterator.return().catch(() => undefined);
      }
    }
    const upstream = Readable.from(replayAndContinue());
    upstream.on('error', (err) => decryptTransform.destroy(err));
    decryptTransform.on('close', () => {
      upstream.destroy();
      destroySource(params.source);
    });
    return upstream.pipe(decryptTransform);
  } catch (error) {
    destroySource(params.source);
    if (typeof iterator.return === 'function') await iterator.return().catch(() => undefined);
    throw error;
  }
}

export async function openAngiae01WebReadStream(
  params: DecryptObjectStreamParams,
): Promise<ReadableStream<Uint8Array>> {
  const nodeStream = await prepareDecryption(params);
  return Readable.toWeb(nodeStream) as ReadableStream<Uint8Array>;
}

export async function decryptAngiae01StreamToBuffer(params: DecryptObjectStreamParams): Promise<Buffer> {
  const nodeStream = await prepareDecryption(params);
  const chunks: Buffer[] = [];
  try {
    for await (const chunk of nodeStream as AsyncIterable<Buffer>) {
      chunks.push(chunk);
    }
    return Buffer.concat(chunks);
  } catch (error) {
    destroySource(params.source);
    nodeStream.destroy();
    throw error;
  }
}

export async function* decryptAngiae01StreamChunks(
  params: DecryptObjectStreamParams,
): AsyncGenerator<Uint8Array> {
  const nodeStream = await prepareDecryption(params);
  try {
    for await (const chunk of nodeStream as AsyncIterable<Uint8Array>) {
      yield chunk;
    }
  } finally {
    destroySource(params.source);
    nodeStream.destroy();
  }
}
