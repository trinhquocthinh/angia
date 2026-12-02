import { afterEach, expect, it, vi } from 'vitest';
import { RegistrationProofSession } from './RegistrationProofSession';
const challenge = {
  parameters: {
    algorithm: 'SHA-256',
    nonce: 'nonce',
    salt: 'salt',
    cost: 1,
    keyLength: 32,
    keyPrefix: '0',
    expiresAt: Math.floor(Date.now() / 1000) + 120,
    data: { purpose: 'register', jti: 'one' },
  },
  signature: 'signed',
};
class FakeWorker {
  static instances: FakeWorker[] = [];
  onmessage: ((event: { data: unknown }) => void) | null = null;
  onerror: (() => void) | null = null;
  terminate = vi.fn();
  postMessage = vi.fn();
  constructor() {
    FakeWorker.instances.push(this);
  }
  solve() {
    this.onmessage?.({ data: { challenge, solution: { counter: 1, derivedKey: '000' } } });
  }
}
function setup() {
  FakeWorker.instances = [];
  vi.stubGlobal('Worker', FakeWorker);
  const fetch = vi.fn().mockResolvedValue({ ok: true, json: async () => challenge });
  vi.stubGlobal('fetch', fetch);
  const changed = vi.fn();
  const session = new RegistrationProofSession(changed);
  return { session, changed, fetch };
}
afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});
it('chưa giải thì không có proof; đã giải chỉ lấy được đúng một lần đồng bộ', async () => {
  const { session, fetch } = setup();
  expect(session.take()).toBeNull();
  await session.start();
  expect(fetch).toHaveBeenCalledWith(
    '/api/auth/register-challenge',
    expect.objectContaining({
      cache: 'no-store',
      credentials: 'same-origin',
      signal: expect.any(AbortSignal),
    }),
  );
  FakeWorker.instances[0]!.solve();
  expect(session.take()).toMatchObject({ challenge, solution: { counter: 1 } });
  expect(session.take()).toBeNull();
  session.dispose();
});
it('làm mới sau gửi dùng worker và proof mới', async () => {
  const { session } = setup();
  await session.start();
  FakeWorker.instances[0]!.solve();
  session.take();
  await session.start();
  expect(FakeWorker.instances).toHaveLength(2);
  expect(session.take()).toBeNull();
  expect(FakeWorker.instances[0]!.terminate).toHaveBeenCalled();
  session.dispose();
});
it('hết hạn xoá sẵn sàng; huỷ không nhận kết quả worker muộn', async () => {
  vi.useFakeTimers();
  const { session, changed } = setup();
  await session.start();
  FakeWorker.instances[0]!.solve();
  vi.advanceTimersByTime(120_001);
  expect(session.take()).toBeNull();
  expect(changed).toHaveBeenLastCalledWith('error');
  session.dispose();
  const count = changed.mock.calls.length;
  FakeWorker.instances[0]!.solve();
  expect(changed).toHaveBeenCalledTimes(count);
});
it('lỗi worker, timeout, lỗi tải đều đóng và cho thử lại', async () => {
  vi.useFakeTimers();
  const { session, changed, fetch } = setup();
  await session.start();
  FakeWorker.instances[0]!.onerror?.();
  expect(changed).toHaveBeenLastCalledWith('error');
  await session.start();
  vi.advanceTimersByTime(30_001);
  expect(changed).toHaveBeenLastCalledWith('error');
  fetch.mockRejectedValueOnce(new Error('offline'));
  await session.start();
  expect(changed).toHaveBeenLastCalledWith('error');
  session.dispose();
});
it('kết quả worker gửi lặp sau khi đã lấy proof không thể cấp lại token', async () => {
  const { session } = setup();
  await session.start();
  const worker = FakeWorker.instances[0]!;
  const late = worker.onmessage!;
  worker.solve();
  expect(session.take()).not.toBeNull();
  late({ data: { challenge, solution: { counter: 1, derivedKey: '000' } } });
  expect(session.take()).toBeNull();
  session.dispose();
});
