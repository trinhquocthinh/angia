import { describe, expect, it, vi } from 'vitest';
import { createApp } from '@src/createApp.js';
import { createBinaryStreamGuard } from '@src/shared/http/createBinaryStreamGuard.js';
import { releaseOnStreamEnd } from '@src/shared/http/releaseOnStreamEnd.js';
import { createFakeFamilyAdminRepository } from '@src/shared/test/createFakeFamilyAdminRepository.js';
import { createStubAiBudgetDeps } from '@src/shared/test/createStubAiBudgetDeps.js';
import { createStubApp } from '@src/shared/test/createStubApp.js';
import { createStubAuthDeps } from '@src/shared/test/createStubAuthDeps.js';
import { createStubDocumentDeps } from '@src/shared/test/createStubDocumentDeps.js';
import { createStubProfileDeps } from '@src/shared/test/createStubProfileDeps.js';
import { createStubProfileLinkDeps } from '@src/shared/test/createStubProfileLinkDeps.js';
import { createStubReviewDeps } from '@src/shared/test/createStubReviewDeps.js';

function streamFromChunks(chunks: Uint8Array[], failOnSecond = false): ReadableStream<Uint8Array> {
  let index = 0;
  return new ReadableStream<Uint8Array>({
    pull(controller) {
      if (index === 1 && failOnSecond) {
        controller.error(new Error('stream broken'));
        return;
      }
      if (index >= chunks.length) {
        controller.close();
        return;
      }
      controller.enqueue(chunks[index++]!);
    },
  });
}

function createLegalStubApp() {
  const baseDeps = createStubReviewDeps();
  return createApp({
    ...baseDeps,
    legal: {
      ...baseDeps.legal,
      current: async () => ({
        terms: {
          id: '11111111-1111-4111-8111-111111111111',
          kind: 'terms',
          version: '1.0.0',
          publishedAt: '2026-01-01T00:00:00.000Z',
          material: false,
          url: '/legal/terms.md',
        },
        privacy: {
          id: '22222222-2222-4222-8222-222222222222',
          kind: 'privacy',
          version: '1.0.0',
          publishedAt: '2026-01-01T00:00:00.000Z',
          material: false,
          url: '/legal/privacy.md',
        },
      }),
    },
    auth: createStubAuthDeps(),
    profileLinks: createStubProfileLinkDeps(),
    documents: createStubDocumentDeps(),
    profiles: createStubProfileDeps(),
    familyAdmin: createFakeFamilyAdminRepository().repository,
    aiBudget: createStubAiBudgetDeps(),
    healthProbes: { db: async () => {}, storage: async () => {} },
  });
}

describe('TC-962: header bảo mật /api/* mặc định & bộ giới hạn stream nhị phân (SPEC-088)', () => {
  it('TC-962: mọi /api/* gắn Cache-Control: no-store và nosniff, trừ /api/legal/current', async () => {
    const app = createStubApp();
    const protectedEndpoints: Array<[string, string, RequestInit?]> = [
      ['GET', '/api/health'],
      ['GET', '/api/browser-policy'],
      ['GET', '/api/me'],
      ['GET', '/api/does-not-exist'],
      ['POST', '/api/auth/password-login', { headers: { 'content-type': 'application/json' }, body: '{bad' }],
    ];
    for (const [method, path, init] of protectedEndpoints) {
      const res = await app.request(path, { method, ...init });
      expect(res.headers.get('cache-control'), `${method} ${path}`).toBe('no-store');
      expect(res.headers.get('x-content-type-options'), `${method} ${path}`).toBe('nosniff');
    }

    const legal = await createLegalStubApp().request('/api/legal/current');
    expect(legal.status).toBe(200);
    expect(legal.headers.get('cache-control')).toBeNull();
    expect(legal.headers.get('x-content-type-options')).toBeNull();
  });

  it('TC-962: releaseOnStreamEnd giữ chỗ tới EOF, lỗi stream hoặc cancel', async () => {
    const releasedOnEof = vi.fn();
    const eofReader = releaseOnStreamEnd(
      streamFromChunks([new Uint8Array([1, 2]), new Uint8Array([3])]),
      releasedOnEof,
    ).getReader();
    expect((await eofReader.read()).value).toEqual(new Uint8Array([1, 2]));
    expect(releasedOnEof).not.toHaveBeenCalled();
    expect((await eofReader.read()).value).toEqual(new Uint8Array([3]));
    expect((await eofReader.read()).done).toBe(true);
    expect(releasedOnEof).toHaveBeenCalledTimes(1);

    const releasedOnError = vi.fn();
    const errReader = releaseOnStreamEnd(
      streamFromChunks([new Uint8Array([1]), new Uint8Array([2])], true),
      releasedOnError,
    ).getReader();
    await errReader.read();
    await expect(errReader.read()).rejects.toThrow('stream broken');
    expect(releasedOnError).toHaveBeenCalledTimes(1);

    const releasedOnCancel = vi.fn();
    const cancelReader = releaseOnStreamEnd(
      streamFromChunks([new Uint8Array([1]), new Uint8Array([2])]),
      releasedOnCancel,
    ).getReader();
    await cancelReader.read();
    await cancelReader.cancel('client closed');
    expect(releasedOnCancel).toHaveBeenCalledTimes(1);
  });

  it('TC-962: createBinaryStreamGuard giới hạn đồng thời (503) không ăn quota và giới hạn tần suất (429)', async () => {
    let now = 1_000_000;
    const guard = createBinaryStreamGuard({
      route: 'document-image',
      perMinute: 2,
      maxConcurrent: 1,
      retryAfterSeconds: 5,
      now: () => now,
    });

    const first = await guard.run('acc-1', async (hold) => hold(streamFromChunks([new Uint8Array([9])])));
    expect(first.ok).toBe(true);

    const busy = await guard.run('acc-1', async (hold) => hold(streamFromChunks([new Uint8Array([8])])));
    expect(busy).toEqual({ ok: false, code: 'ERR_UPLOAD_BUSY', retryAfterSeconds: 5 });

    if (first.ok) {
      await new Response(first.value).arrayBuffer();
    }

    const second = await guard.run('acc-1', async (hold) => hold(streamFromChunks([new Uint8Array([7])])));
    expect(second.ok).toBe(true);
    if (second.ok) await new Response(second.value).arrayBuffer();

    const rateLimited = await guard.run('acc-1', async (hold) =>
      hold(streamFromChunks([new Uint8Array([6])])),
    );
    expect(rateLimited).toMatchObject({ ok: false, code: 'ERR_RATE_LIMITED' });
    if (!rateLimited.ok) expect(rateLimited.retryAfterSeconds).toBeGreaterThanOrEqual(1);

    const otherUser = await guard.run('acc-2', async (hold) => hold(streamFromChunks([new Uint8Array([5])])));
    expect(otherUser.ok).toBe(true);
    if (otherUser.ok) await new Response(otherUser.value).arrayBuffer();

    now += 60_001;
    const recovered = await guard.run('acc-1', async (hold) => hold(streamFromChunks([new Uint8Array([4])])));
    expect(recovered.ok).toBe(true);
    if (recovered.ok) await new Response(recovered.value).arrayBuffer();
  });

  it('TC-962: releaseOnStreamEnd quá hạn maxHoldMs chủ động hủy upstream và kết thúc lỗi trước khi nhả slot', async () => {
    vi.useFakeTimers();
    try {
      const cancelUpstream = vi.fn();
      const release = vi.fn();
      let pushed = false;
      const stalled = new ReadableStream<Uint8Array>({
        pull(controller) {
          if (!pushed) {
            pushed = true;
            controller.enqueue(new Uint8Array([1, 2, 3]));
          }
          // Giữ mở vô hạn để mô phỏng client tải chậm quá maxHoldMs.
        },
        cancel(reason) {
          cancelUpstream(reason);
        },
      });
      const reader = releaseOnStreamEnd(stalled, release, 5_000).getReader();
      expect((await reader.read()).value).toEqual(new Uint8Array([1, 2, 3]));
      expect(release).not.toHaveBeenCalled();

      const readAssertion = expect(reader.read()).rejects.toThrow();
      await vi.advanceTimersByTimeAsync(5_000);

      expect(release).toHaveBeenCalledTimes(1);
      expect(cancelUpstream).toHaveBeenCalledTimes(1);
      await readAssertion;
    } finally {
      vi.useRealTimers();
    }
  });
});
