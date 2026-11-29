import { afterEach, describe, expect, it, vi } from 'vitest';
import { waitForTourAnchor } from './waitForTourAnchor';

describe('waitForTourAnchor', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('TC-863: trả ngay phần tử nếu đã hiện trên DOM', async () => {
    const element = { id: 'ready' } as unknown as Element;
    await expect(waitForTourAnchor(() => element)).resolves.toBe(element);
  });

  it('TC-863: chờ tới khi phần tử xuất hiện rồi trả về phần tử đó', async () => {
    vi.useFakeTimers();
    let current: Element | null = null;
    const expected = { id: 'delayed' } as unknown as Element;
    const promise = waitForTourAnchor(() => current, { timeoutMs: 500, intervalMs: 25 });

    await vi.advanceTimersByTimeAsync(50);
    current = expected;
    await vi.advanceTimersByTimeAsync(30);

    await expect(promise).resolves.toBe(expected);
  });

  it('TC-863: hết thời gian chờ hoặc bị hủy qua AbortSignal thì trả về null', async () => {
    vi.useFakeTimers();
    const timedOut = waitForTourAnchor(() => null, { timeoutMs: 120, intervalMs: 20 });
    await vi.advanceTimersByTimeAsync(150);
    await expect(timedOut).resolves.toBeNull();

    const controller = new AbortController();
    const aborted = waitForTourAnchor(() => null, {
      timeoutMs: 1000,
      intervalMs: 20,
      signal: controller.signal,
    });
    controller.abort();
    await expect(aborted).resolves.toBeNull();
  });
});
