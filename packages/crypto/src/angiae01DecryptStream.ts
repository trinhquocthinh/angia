import { createDecipheriv, type KeyObject } from 'node:crypto';
import { Transform } from 'node:stream';
import {
  ANGIAE01_HEADER_BYTES,
  ANGIAE01_MAX_ENC_CHUNK_BYTES,
  ANGIAE01_TAG_BYTES,
  buildAngiae01ChunkAad,
  deriveAngiae01ChunkIv,
  parseAngiae01Header,
  type Angiae01Header,
} from './angiae01Format.js';
import { EncryptionIntegrityError } from './errors.js';

export interface Angiae01DecryptOptions {
  readonly key: KeyObject;
  readonly aadPrefixBytes: Uint8Array;
  readonly preParsedHeader?: Angiae01Header;
  readonly maxPlaintextBytes?: number;
}

export class Angiae01PlaintextLimitError extends Error {
  readonly code = 'ERR_ANGIAE01_LIMIT';
  constructor() {
    super('Kích thước dữ liệu giải mã vượt ngưỡng cho phép.');
    this.name = 'Angiae01PlaintextLimitError';
  }
}

function openChunk(
  key: KeyObject,
  header: Angiae01Header,
  aadPrefixBytes: Uint8Array,
  encryptedChunk: Uint8Array,
  chunkIndex: number,
  isFinal: boolean,
): Buffer {
  if (encryptedChunk.byteLength < ANGIAE01_TAG_BYTES) {
    throw new EncryptionIntegrityError('Chunk ANGIAE01 bị cắt ngắn trước thẻ xác thực GCM.');
  }
  const splitAt = encryptedChunk.byteLength - ANGIAE01_TAG_BYTES;
  const iv = deriveAngiae01ChunkIv(header.streamId, chunkIndex);
  const aad = buildAngiae01ChunkAad(header.headerBytes, aadPrefixBytes, chunkIndex, isFinal);
  try {
    const decipher = createDecipheriv('aes-256-gcm', key, iv, { authTagLength: ANGIAE01_TAG_BYTES });
    decipher.setAAD(aad);
    decipher.setAuthTag(encryptedChunk.subarray(splitAt));
    return Buffer.concat([decipher.update(encryptedChunk.subarray(0, splitAt)), decipher.final()]);
  } catch {
    throw new EncryptionIntegrityError('Xác thực AEAD chunk ANGIAE01 thất bại.');
  }
}

function copyIntoBuffer(dst: Buffer, dstOffset: number, src: Buffer, srcOffset: number): number {
  const take = Math.min(dst.byteLength - dstOffset, src.length - srcOffset);
  src.copy(dst, dstOffset, srcOffset, srcOffset + take);
  return take;
}

function createDecryptDecoder(options: Angiae01DecryptOptions) {
  let header: Angiae01Header | undefined = options.preParsedHeader;
  const headerStage = Buffer.allocUnsafe(ANGIAE01_HEADER_BYTES);
  let headerBytesRead = header ? ANGIAE01_HEADER_BYTES : 0;
  const aadPrefixBytes = Buffer.from(options.aadPrefixBytes);
  const stage = Buffer.allocUnsafe(ANGIAE01_MAX_ENC_CHUNK_BYTES);
  let stagedBytes = 0;
  let chunkIndex = 0;
  let plaintextBytes = 0;

  const pushPlain = (emit: (buf: Buffer) => void, enc: Uint8Array, isFinal: boolean) => {
    const expectedPlain = enc.byteLength - ANGIAE01_TAG_BYTES;
    if (
      options.maxPlaintextBytes !== undefined &&
      plaintextBytes + expectedPlain > options.maxPlaintextBytes
    ) {
      throw new Angiae01PlaintextLimitError();
    }
    const plain = openChunk(options.key, header!, aadPrefixBytes, enc, chunkIndex++, isFinal);
    plaintextBytes += plain.byteLength;
    if (plain.byteLength > 0) emit(plain);
  };

  return {
    pushChunk(chunk: Buffer, emit: (buf: Buffer) => void) {
      let offset = 0;
      if (!header) {
        offset = copyIntoBuffer(headerStage, headerBytesRead, chunk, 0);
        headerBytesRead += offset;
        if (headerBytesRead === ANGIAE01_HEADER_BYTES) header = parseAngiae01Header(headerStage);
      }
      while (offset < chunk.length) {
        if (stagedBytes === ANGIAE01_MAX_ENC_CHUNK_BYTES) {
          pushPlain(emit, stage, false);
          stagedBytes = 0;
        }
        const take = copyIntoBuffer(stage, stagedBytes, chunk, offset);
        stagedBytes += take;
        offset += take;
      }
    },
    finish(emit: (buf: Buffer) => void) {
      if (!header) throw new EncryptionIntegrityError('Luồng ANGIAE01 kết thúc trước khi đủ 26B header.');
      if (stagedBytes === ANGIAE01_TAG_BYTES && chunkIndex > 0) {
        throw new EncryptionIntegrityError('Không cho phép chunk cuối rỗng khi dữ liệu > 0 byte.');
      }
      pushPlain(emit, stage.subarray(0, stagedBytes), true);
    },
    wipe() {
      stage.fill(0);
      headerStage.fill(0);
    },
  };
}

export function createAngiae01DecryptStream(options: Angiae01DecryptOptions): Transform {
  const decoder = createDecryptDecoder(options);
  return new Transform({
    transform(chunk: Buffer, _encoding, callback) {
      try {
        decoder.pushChunk(chunk, (b) => this.push(b));
        callback();
      } catch (error) {
        callback(error instanceof Error ? error : new Error(String(error)));
      }
    },
    flush(callback) {
      try {
        decoder.finish((b) => this.push(b));
        callback();
      } catch (error) {
        callback(error instanceof Error ? error : new Error(String(error)));
      } finally {
        decoder.wipe();
      }
    },
    destroy(error, callback) {
      decoder.wipe();
      callback(error);
    },
  });
}
