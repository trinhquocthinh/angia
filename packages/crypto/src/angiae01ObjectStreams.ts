import type { KeyObject } from 'node:crypto';
import { Readable } from 'node:stream';
import { createAngiae01DecryptStream } from './angiae01DecryptStream.js';
import {
  ANGIAE01_HEADER_BYTES,
  buildAngiae01ExportAadPrefix,
  buildAngiae01ObjectAadPrefix,
  parseAngiae01Header,
  type Angiae01Header,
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

export interface DecryptExportStreamParams {
  readonly source: Readable | AsyncIterable<Uint8Array>;
  readonly exportId: string;
  readonly objectKey: string;
  readonly key: KeyObject;
  readonly maxPlaintextBytes?: number;
}

function destroySource(source: Readable | AsyncIterable<Uint8Array>, err?: Error): void {
  if (source instanceof Readable && !source.destroyed) {
    source.destroy(err);
  }
}

async function prepareDecryptionWithResolver(
  source: Readable | AsyncIterable<Uint8Array>,
  maxPlaintextBytes: number | undefined,
  resolve: (header: Angiae01Header) => Promise<{ readonly key: KeyObject; readonly aadPrefixBytes: Buffer }>,
): Promise<Readable> {
  const iterator = source[Symbol.asyncIterator]();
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
    const { key, aadPrefixBytes } = await resolve(header);
    const decryptTransform = createAngiae01DecryptStream({
      key,
      aadPrefixBytes,
      preParsedHeader: header,
      ...(maxPlaintextBytes !== undefined ? { maxPlaintextBytes } : {}),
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
      destroySource(source);
    });
    return upstream.pipe(decryptTransform);
  } catch (error) {
    destroySource(source);
    if (typeof iterator.return === 'function') await iterator.return().catch(() => undefined);
    throw error;
  }
}

async function collectNodeStream(
  source: Readable | AsyncIterable<Uint8Array>,
  nodeStream: Readable,
): Promise<Buffer> {
  const chunks: Buffer[] = [];
  try {
    for await (const chunk of nodeStream as AsyncIterable<Buffer>) {
      chunks.push(chunk);
    }
    return Buffer.concat(chunks);
  } catch (error) {
    destroySource(source);
    nodeStream.destroy();
    throw error;
  }
}

function prepareObjectDecryption(params: DecryptObjectStreamParams): Promise<Readable> {
  return prepareDecryptionWithResolver(params.source, params.maxPlaintextBytes, async (header) => ({
    key: await params.keyProvider.getObjectKeyByVersion(params.familyId, header.dekVersion),
    aadPrefixBytes: buildAngiae01ObjectAadPrefix(params.familyId, params.objectKey),
  }));
}

function prepareExportDecryption(params: DecryptExportStreamParams): Promise<Readable> {
  return prepareDecryptionWithResolver(params.source, params.maxPlaintextBytes, async (header) => {
    if (header.dekVersion !== 0) {
      throw new EncryptionIntegrityError('Header ANGIAE01 gói xuất bắt buộc dek_version = 0.');
    }
    return {
      key: params.key,
      aadPrefixBytes: buildAngiae01ExportAadPrefix(params.exportId, params.objectKey),
    };
  });
}

export async function openAngiae01WebReadStream(
  params: DecryptObjectStreamParams,
): Promise<ReadableStream<Uint8Array>> {
  const nodeStream = await prepareObjectDecryption(params);
  return Readable.toWeb(nodeStream) as ReadableStream<Uint8Array>;
}

export async function decryptAngiae01StreamToBuffer(params: DecryptObjectStreamParams): Promise<Buffer> {
  return collectNodeStream(params.source, await prepareObjectDecryption(params));
}

export async function* decryptAngiae01StreamChunks(
  params: DecryptObjectStreamParams,
): AsyncGenerator<Uint8Array> {
  const nodeStream = await prepareObjectDecryption(params);
  try {
    for await (const chunk of nodeStream as AsyncIterable<Uint8Array>) {
      yield chunk;
    }
  } finally {
    destroySource(params.source);
    nodeStream.destroy();
  }
}

export async function openAngiae01ExportWebReadStream(
  params: DecryptExportStreamParams,
): Promise<ReadableStream<Uint8Array>> {
  const nodeStream = await prepareExportDecryption(params);
  return Readable.toWeb(nodeStream) as ReadableStream<Uint8Array>;
}

export async function decryptAngiae01ExportToBuffer(params: DecryptExportStreamParams): Promise<Buffer> {
  return collectNodeStream(params.source, await prepareExportDecryption(params));
}
