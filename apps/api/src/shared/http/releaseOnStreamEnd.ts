const streamCleanupRegistry = new FinalizationRegistry<() => void>((release) => {
  release();
});

function scheduleHoldTimeout(
  maxHoldMs: number,
  onTimeout: (err: Error) => void,
): ReturnType<typeof setTimeout> | undefined {
  if (maxHoldMs <= 0) return undefined;
  const timer = setTimeout(() => onTimeout(new Error('Quá thời gian giữ luồng tải nhị phân.')), maxHoldMs);
  timer.unref?.();
  return timer;
}

// Bọc ReadableStream để giữ slot đồng thời suốt quá trình truyền chunk và luôn nhả chỗ khi EOF/lỗi/hủy/GC.
// highWaterMark: 1 giúp Hono đẩy chunk đầu ra socket trước khi đọc chunk kế tiếp (TC-946).
export function releaseOnStreamEnd(
  stream: ReadableStream<Uint8Array>,
  release: () => void,
  maxHoldMs = 60_000,
): ReadableStream<Uint8Array> {
  const reader = stream.getReader();
  const token = {};
  let released = false;
  let streamController: ReadableStreamDefaultController<Uint8Array> | undefined;

  const done = () => {
    if (released) return;
    released = true;
    if (timer !== undefined) clearTimeout(timer);
    streamCleanupRegistry.unregister(token);
    release();
  };

  const timer = scheduleHoldTimeout(maxHoldMs, (err) => {
    if (released) return;
    void reader.cancel(err).catch(() => {});
    try {
      streamController?.error(err);
    } catch {
      // Controller có thể đã đóng hoặc lỗi trước đó.
    }
    done();
  });

  const wrapped = new ReadableStream<Uint8Array>(
    {
      start(controller) {
        streamController = controller;
      },
      async pull(controller) {
        try {
          const chunk = await reader.read();
          if (chunk.done) {
            done();
            controller.close();
            return;
          }
          controller.enqueue(chunk.value);
        } catch (error) {
          await reader.cancel().catch(() => {});
          done();
          controller.error(error);
        }
      },
      async cancel(reason) {
        try {
          await reader.cancel(reason).catch(() => {});
        } finally {
          done();
        }
      },
    },
    { highWaterMark: 1 },
  );

  streamCleanupRegistry.register(wrapped, done, token);
  return wrapped;
}
