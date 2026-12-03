import { createCipheriv, type KeyObject } from 'node:crypto';
import { Transform } from 'node:stream';
import {
  ANGIAE01_CHUNK_BYTES,
  ANGIAE01_TAG_BYTES,
  buildAngiae01ChunkAad,
  deriveAngiae01ChunkIv,
  encodeAngiae01Header,
  parseAngiae01Header,
} from './angiae01Format.js';

export interface Angiae01EncryptOptions {
  readonly dekVersion: number;
  readonly key: KeyObject;
  readonly aadPrefixBytes: Uint8Array;
  readonly streamId?: Uint8Array;
}

function sealChunk(
  key: KeyObject,
  headerBytes: Uint8Array,
  streamId: Uint8Array,
  aadPrefixBytes: Uint8Array,
  plaintext: Uint8Array,
  chunkIndex: number,
  isFinal: boolean,
): Buffer {
  const iv = deriveAngiae01ChunkIv(streamId, chunkIndex);
  const aad = buildAngiae01ChunkAad(headerBytes, aadPrefixBytes, chunkIndex, isFinal);
  const cipher = createCipheriv('aes-256-gcm', key, iv, { authTagLength: ANGIAE01_TAG_BYTES });
  cipher.setAAD(aad);
  const ct = cipher.update(plaintext);
  const fin = cipher.final();
  const tag = cipher.getAuthTag();
  return Buffer.concat([ct, fin, tag]);
}

export function createAngiae01EncryptStream(options: Angiae01EncryptOptions): Transform {
  const headerBytes = encodeAngiae01Header(options.dekVersion, options.streamId);
  const { streamId } = parseAngiae01Header(headerBytes);
  const aadPrefixBytes = Buffer.from(options.aadPrefixBytes);
  const stage = Buffer.allocUnsafe(ANGIAE01_CHUNK_BYTES);
  let stagedBytes = 0;
  let chunkIndex = 0;
  let headerSent = false;

  const seal = (plain: Uint8Array, isFinal: boolean) =>
    sealChunk(options.key, headerBytes, streamId, aadPrefixBytes, plain, chunkIndex++, isFinal);

  return new Transform({
    transform(chunk: Buffer, _encoding, callback) {
      try {
        if (!headerSent) {
          this.push(headerBytes);
          headerSent = true;
        }
        let offset = 0;
        while (offset < chunk.length) {
          if (stagedBytes === ANGIAE01_CHUNK_BYTES) {
            this.push(seal(stage, false));
            stagedBytes = 0;
          }
          const take = Math.min(ANGIAE01_CHUNK_BYTES - stagedBytes, chunk.length - offset);
          chunk.copy(stage, stagedBytes, offset, offset + take);
          stagedBytes += take;
          offset += take;
        }
        callback();
      } catch (error) {
        callback(error instanceof Error ? error : new Error(String(error)));
      }
    },
    flush(callback) {
      try {
        if (!headerSent) {
          this.push(headerBytes);
          headerSent = true;
        }
        this.push(seal(stage.subarray(0, stagedBytes), true));
        callback();
      } catch (error) {
        callback(error instanceof Error ? error : new Error(String(error)));
      } finally {
        stage.fill(0);
      }
    },
    destroy(error, callback) {
      stage.fill(0);
      callback(error);
    },
  });
}

export function encryptBytesToAngiae01(options: Angiae01EncryptOptions, plaintext: Uint8Array): Buffer {
  const headerBytes = encodeAngiae01Header(options.dekVersion, options.streamId);
  const { streamId } = parseAngiae01Header(headerBytes);
  const aadPrefixBytes = Buffer.from(options.aadPrefixBytes);
  const out: Buffer[] = [headerBytes];

  if (plaintext.byteLength === 0) {
    out.push(sealChunk(options.key, headerBytes, streamId, aadPrefixBytes, Buffer.alloc(0), 0, true));
    return Buffer.concat(out);
  }

  let chunkIndex = 0;
  for (let offset = 0; offset < plaintext.byteLength; offset += ANGIAE01_CHUNK_BYTES) {
    const end = Math.min(offset + ANGIAE01_CHUNK_BYTES, plaintext.byteLength);
    out.push(
      sealChunk(
        options.key,
        headerBytes,
        streamId,
        aadPrefixBytes,
        plaintext.subarray(offset, end),
        chunkIndex++,
        end === plaintext.byteLength,
      ),
    );
  }
  return Buffer.concat(out);
}
