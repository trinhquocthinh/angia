import { createConcurrencyLimit } from './createConcurrencyLimit.js';
import { createSlidingWindowLimiter } from './createSlidingWindowLimiter.js';
import { releaseOnStreamEnd } from './releaseOnStreamEnd.js';

export type BinaryStreamLimitsConfig = {
  imagePerMinute?: number;
  imageMaxConcurrent?: number;
  exportPerMinute?: number;
  exportMaxConcurrent?: number;
  now?: () => number;
};

type BinaryGuardFailure = {
  ok: false;
  code: 'ERR_RATE_LIMITED' | 'ERR_UPLOAD_BUSY';
  retryAfterSeconds: number;
};

type BinaryGuardResult<T> = { ok: true; value: T } | BinaryGuardFailure;

export function createBinaryStreamGuard(options: {
  route: 'document-image' | 'data-export-file';
  perMinute: number;
  maxConcurrent: number;
  retryAfterSeconds: number;
  now?: () => number;
}) {
  const limiter = createSlidingWindowLimiter({
    limit: options.perMinute,
    windowMs: 60_000,
    now: options.now ?? (() => Date.now()),
  });
  const slots = createConcurrencyLimit(options.maxConcurrent);

  return {
    async run<T>(
      accountId: string,
      execute: (hold: (stream: ReadableStream<Uint8Array>) => ReadableStream<Uint8Array>) => Promise<T>,
    ): Promise<BinaryGuardResult<T>> {
      const key = `${accountId}:${options.route}`;
      const hit = limiter.hit(key);
      if (!hit.ok) {
        return { ok: false, code: 'ERR_RATE_LIMITED', retryAfterSeconds: hit.retryAfterSeconds };
      }
      const release = slots.tryAcquire();
      if (!release) {
        // Bị từ chối vì hết slot đồng thời không làm mất quota tần suất của người dùng.
        limiter.refund(key);
        return { ok: false, code: 'ERR_UPLOAD_BUSY', retryAfterSeconds: options.retryAfterSeconds };
      }
      let handedToStream = false;
      try {
        const value = await execute((stream) => {
          handedToStream = true;
          return releaseOnStreamEnd(stream, release);
        });
        return { ok: true, value };
      } finally {
        if (!handedToStream) release();
      }
    },
  };
}
