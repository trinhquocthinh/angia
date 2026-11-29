export interface WaitForTourAnchorOptions {
  timeoutMs?: number;
  intervalMs?: number;
  signal?: AbortSignal;
}

export function waitForTourAnchor(
  find: () => Element | null,
  { timeoutMs = 2500, intervalMs = 50, signal }: WaitForTourAnchorOptions = {},
): Promise<Element | null> {
  if (signal?.aborted) return Promise.resolve(null);
  const immediate = find();
  if (immediate) return Promise.resolve(immediate);

  return new Promise((resolve) => {
    let settled = false;
    let observer: MutationObserver | null = null;
    let timerId: ReturnType<typeof setInterval> | null = null;
    let timeoutId: ReturnType<typeof setTimeout> | null = null;

    const finish = (value: Element | null) => {
      if (settled) return;
      settled = true;
      observer?.disconnect();
      if (timerId !== null) clearInterval(timerId);
      if (timeoutId !== null) clearTimeout(timeoutId);
      signal?.removeEventListener('abort', onAbort);
      resolve(value);
    };

    const check = () => {
      if (signal?.aborted) {
        finish(null);
        return;
      }
      const found = find();
      if (found) finish(found);
    };

    const onAbort = () => finish(null);
    signal?.addEventListener('abort', onAbort, { once: true });

    if (typeof MutationObserver !== 'undefined' && typeof document !== 'undefined' && document.body) {
      observer = new MutationObserver(check);
      observer.observe(document.body, { childList: true, subtree: true, attributes: true });
    }
    timerId = setInterval(check, intervalMs);
    timeoutId = setTimeout(() => finish(find()), timeoutMs);
  });
}
