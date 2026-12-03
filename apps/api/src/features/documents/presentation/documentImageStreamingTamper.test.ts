import {
  ANGIAE01_CHUNK_BYTES,
  buildAngiae01ObjectAadPrefix,
  deriveFamilySubkeys,
  encryptBytesToAngiae01,
  EncryptionKeyUnavailableError,
  generateFamilyDek,
  type FamilyObjectKeyProvider,
} from '@angia/crypto';
import { GetObjectCommand, type S3Client } from '@aws-sdk/client-s3';
import { serve } from '@hono/node-server';
import { OpenAPIHono } from '@hono/zod-openapi';
import { once } from 'node:events';
import { request } from 'node:http';
import { Readable } from 'node:stream';
import { describe, expect, it } from 'vitest';
import type { AppEnv } from '@src/shared/http/AppEnv.js';
import { errorResponse } from '@src/shared/http/errorResponse.js';
import { createMemoryReviewRepository } from '@src/shared/test/createMemoryReviewRepository.js';
import { reviewDocument } from '@src/shared/test/reviewDocumentFixture.js';
import { createS3ObjectReader } from '../infrastructure/createS3ObjectReader.js';
import { registerReviewRoutes } from './registerReviewRoutes.js';

const famId = '11111111-1111-4111-8111-111111111111';
const docId = '22222222-2222-4222-8222-222222222222';
const imageKey = `families/${famId}/profiles/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa/documents/${docId}/images/sanitized.jpg`;

function buildApp(reader: ReturnType<typeof createS3ObjectReader>) {
  const memory = createMemoryReviewRepository([reviewDocument({ id: docId, familyId: famId, imageKey })]);
  const app = new OpenAPIHono<AppEnv>();
  app.onError((error, c) => {
    if (error instanceof EncryptionKeyUnavailableError) {
      return errorResponse(c, 'ERR_ENCRYPTION_KEY_UNAVAILABLE');
    }
    return errorResponse(c, 'ERR_INTERNAL');
  });
  app.use('*', async (c, next) => {
    c.set('session', {
      role: 'main',
      account: { id: 'acc-1', displayName: 'Chủ hộ', isSystemAdmin: false, healthProfileId: null },
      family: { id: famId, name: 'Nhà A' },
    } as AppEnv['Variables']['session']);
    await next();
  });
  registerReviewRoutes(app, { repository: memory.repository, reader });
  return app;
}

describe('TC-946 & SPEC-087: cắt đứt socket HTTP khi hỏng chunk giữa luồng ảnh', () => {
  it('trả 503 ERR_ENCRYPTION_KEY_UNAVAILABLE khi thiếu KEK/DEK trước khi mở stream 200', async () => {
    const plain = Buffer.alloc(100, 1);
    const sub = deriveFamilySubkeys(generateFamilyDek(), famId, 1);
    const enc = encryptBytesToAngiae01(
      { dekVersion: 1, key: sub.objKey, aadPrefixBytes: buildAngiae01ObjectAadPrefix(famId, imageKey) },
      plain,
    );
    const client = {
      send: async (cmd: unknown) =>
        cmd instanceof GetObjectCommand
          ? {
              Body: Object.assign(Readable.from([enc]), {
                transformToWebStream: () => Readable.toWeb(Readable.from([enc])),
              }),
              ContentType: 'application/octet-stream',
              ContentLength: enc.byteLength,
            }
          : {},
    } as unknown as S3Client;
    const missingProvider: FamilyObjectKeyProvider = {
      getActiveObjectKey: async () => {
        throw new EncryptionKeyUnavailableError('missing kek');
      },
      getObjectKeyByVersion: async () => {
        throw new EncryptionKeyUnavailableError('missing kek');
      },
    };
    const app = buildApp(createS3ObjectReader(client, 'bucket', missingProvider));
    const res = await app.request(`/api/source-documents/${docId}/image`);
    expect(res.status).toBe(503);
    expect(await res.json()).toMatchObject({ error: { code: 'ERR_ENCRYPTION_KEY_UNAVAILABLE' } });
  });

  it('TC-946: sai chunk thứ 2 sau khi đã flush HTTP 200 làm sập luồng socket, client phát hiện dữ liệu cụt', async () => {
    const plain = Buffer.alloc(ANGIAE01_CHUNK_BYTES + 1024, 0x5a);
    const sub = deriveFamilySubkeys(generateFamilyDek(), famId, 1);
    const enc = encryptBytesToAngiae01(
      { dekVersion: 1, key: sub.objKey, aadPrefixBytes: buildAngiae01ObjectAadPrefix(famId, imageKey) },
      plain,
    );
    enc[enc.byteLength - 1] = enc[enc.byteLength - 1]! ^ 0xff;
    const s3Stream = Readable.from([enc.subarray(0, 26 + 65_552 + 1), enc.subarray(26 + 65_552 + 1)]);
    const client = {
      send: async () => ({
        Body: Object.assign(s3Stream, {
          transformToWebStream: () => Readable.toWeb(s3Stream),
        }),
        ContentType: 'application/octet-stream',
        ContentLength: enc.byteLength,
      }),
    } as unknown as S3Client;
    const provider: FamilyObjectKeyProvider = {
      getActiveObjectKey: async () => ({ dekVersion: 1, key: sub.objKey }),
      getObjectKeyByVersion: async () => sub.objKey,
    };

    const app = buildApp(createS3ObjectReader(client, 'bucket', provider));
    const server = serve({ fetch: app.fetch, port: 0, hostname: '127.0.0.1' });
    await once(server, 'listening');
    const addr = server.address();
    if (!addr || typeof addr === 'string') throw new Error('no address');

    try {
      const outcome = await new Promise<{
        statusCode: number;
        contentLength: string | undefined;
        receivedBytes: number;
        complete: boolean;
        abortedOrErrored: boolean;
      }>((resolve) => {
        const req = request(
          {
            hostname: '127.0.0.1',
            port: addr.port,
            path: `/api/source-documents/${docId}/image`,
            method: 'GET',
          },
          (res) => {
            const chunks: Buffer[] = [];
            let settled = false;
            const finish = (abortedOrErrored: boolean) => {
              if (settled) return;
              settled = true;
              resolve({
                statusCode: res.statusCode ?? 0,
                contentLength: res.headers['content-length'],
                receivedBytes: Buffer.concat(chunks).byteLength,
                complete: res.complete,
                abortedOrErrored,
              });
            };
            res.on('data', (chunk: Buffer) => chunks.push(chunk));
            res.on('error', () => finish(true));
            res.on('aborted', () => finish(true));
            res.on('end', () => finish(!res.complete));
          },
        );
        req.on('error', () =>
          resolve({
            statusCode: 200,
            contentLength: undefined,
            receivedBytes: 0,
            complete: false,
            abortedOrErrored: true,
          }),
        );
        req.end();
      });

      expect(outcome.statusCode).toBe(200);
      expect(outcome.contentLength).toBe(String(plain.byteLength));
      expect(outcome.receivedBytes).toBeLessThan(plain.byteLength);
      expect(outcome.complete && !outcome.abortedOrErrored).toBe(false);
    } finally {
      if ('closeAllConnections' in server) server.closeAllConnections();
      await new Promise<void>((r) => server.close(() => r()));
    }
  });
});
