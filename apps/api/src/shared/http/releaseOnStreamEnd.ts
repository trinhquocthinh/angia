const streamCleanupRegistry = new FinalizationRegistry<() => void>((release) => {
  release();
});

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
  let timer: ReturnType<typeof setTimeout> | undefined;

  const done = () => {
    if (released) return;
    released = true;
    if (timer !== undefined) clearTimeout(timer);
    streamCleanupRegistry.unregister(token);
    release();
  };

  if (maxHoldMs > 0) {
    timer = setTimeout(done, maxHoldMs);
    timer.unref?.();
  }

  const wrapped = new ReadableStream<Uint8Array>(
    {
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
