import type { FamilyObjectKeyProvider } from '@angia/crypto';
import {
  DeleteObjectCommand,
  GetObjectCommand,
  NoSuchKey,
  PutObjectCommand,
  type S3Client,
} from '@aws-sdk/client-s3';
import { Readable } from 'node:stream';
import type { ObjectStorage } from '@src/features/documents/application/ports.js';
import type { ObjectReader } from '@src/features/documents/application/reviewPorts.js';
import { createS3ObjectReader } from '@src/features/documents/infrastructure/createS3ObjectReader.js';
import { createS3ObjectStorage } from '@src/features/documents/infrastructure/createS3ObjectStorage.js';
import type { ProfileObjectStorage } from '@src/features/profiles/application/ports.js';

async function collectBodyBytes(body: unknown): Promise<Uint8Array> {
  if (body instanceof Uint8Array) return new Uint8Array(body);
  const chunks: Uint8Array[] = [];
  for await (const chunk of body as AsyncIterable<Uint8Array>) chunks.push(Buffer.from(chunk));
  return new Uint8Array(Buffer.concat(chunks));
}

function createMemoryS3Client(
  objects: Map<string, { body: Uint8Array; contentType: string }>,
  beforePut: () => Promise<void>,
): S3Client {
  return {
    send: async (cmd: unknown) => {
      if (cmd instanceof PutObjectCommand) {
        await beforePut();
        const bytes = await collectBodyBytes(cmd.input.Body);
        objects.set(cmd.input.Key!, {
          body: bytes,
          contentType: cmd.input.ContentType ?? 'application/octet-stream',
        });
        return {};
      }
      if (cmd instanceof GetObjectCommand) {
        const entry = objects.get(cmd.input.Key!);
        if (!entry) throw new NoSuchKey({ message: 'missing', $metadata: {} });
        return {
          Body: Readable.from([entry.body]),
          ContentType: entry.contentType,
          ContentLength: entry.body.byteLength,
        };
      }
      if (cmd instanceof DeleteObjectCommand) {
        objects.delete(cmd.input.Key!);
        return {};
      }
      throw new Error('Unsupported mock S3 command');
    },
  } as unknown as S3Client;
}

function createPlainObjectAdapter(
  objects: Map<string, { body: Uint8Array; contentType: string }>,
  beforePut: () => Promise<void>,
): { storage: ObjectStorage; reader: ObjectReader } {
  return {
    storage: {
      put: async (key, stream, contentType) => {
        await beforePut();
        objects.set(key, { body: new Uint8Array(await new Response(stream).arrayBuffer()), contentType });
      },
      delete: async (key) => {
        objects.delete(key);
      },
    },
    reader: {
      get: async (key) => {
        const o = objects.get(key);
        return o
          ? {
              body: new Blob([o.body]).stream(),
              contentType: o.contentType,
              contentLength: o.body.byteLength,
            }
          : null;
      },
    },
  };
}

// S3 giả trong bộ nhớ: test route/RLS trên PostgreSQL thật; truyền encryptProvider để chạy qua ANGIAE01 thật.
export function createMemoryObjectStorage(encryptProvider?: FamilyObjectKeyProvider) {
  const objects = new Map<string, { body: Uint8Array; contentType: string }>();
  let failAt: number | null = null;
  let putsSinceArm = 0;
  const failNthPut = (n: number) => {
    failAt = n;
    putsSinceArm = 0;
  };
  let hold: { reached: () => void; gate: Promise<void> } | null = null;
  const holdNextPut = () => {
    let reached!: () => void;
    let release!: () => void;
    const arrived = new Promise<void>((resolve) => (reached = resolve));
    hold = { reached, gate: new Promise<void>((resolve) => (release = resolve)) };
    return { arrived, release };
  };
  const beforePut = async () => {
    const held = hold;
    if (held) {
      hold = null;
      held.reached();
      await held.gate;
    }
    if (failAt !== null && ++putsSinceArm === failAt) {
      failAt = null;
      throw new Error('S3 lỗi giả lập');
    }
  };
  const mockS3 = createMemoryS3Client(objects, beforePut);
  const { storage, reader } = encryptProvider
    ? {
        storage: createS3ObjectStorage(mockS3, 'test-bucket', 30_000, encryptProvider),
        reader: createS3ObjectReader(mockS3, 'test-bucket', encryptProvider),
      }
    : createPlainObjectAdapter(objects, beforePut);
  let failDeletePrefix = false;
  const failNextDeletePrefix = () => (failDeletePrefix = true);
  const profileStorage: ProfileObjectStorage = {
    deletePrefix: async (prefix) => {
      if (failDeletePrefix) {
        failDeletePrefix = false;
        throw new Error('S3 lỗi giả lập');
      }
      const keys = [...objects.keys()].filter((key) => key.startsWith(prefix));
      keys.forEach((key) => objects.delete(key));
      return keys.length;
    },
  };
  return { storage, reader, profileStorage, objects, failNthPut, holdNextPut, failNextDeletePrefix };
}
