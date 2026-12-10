import { afterEach, expect, it, vi } from 'vitest';
import { RegistrationProofSession } from './RegistrationProofSession';

function makeChallenge(jti: string, ttlSeconds = 120) {
  return {
    parameters: {
      algorithm: 'SHA-256' as const,
      nonce: `nonce-${jti}`,
      salt: `salt-${jti}`,
      cost: 1 as const,
      keyLength: 32 as const,
      keyPrefix: '0',
      expiresAt: Math.floor(Date.now() / 1000) + ttlSeconds,
      data: { purpose: 'register' as const, jti },
    },
    signature: `signed-${jti}`,
  };
}

class FakeWorker {
  static instances: FakeWorker[] = [];
  onmessage: ((event: { data: unknown }) => void) | null = null;
  onerror: (() => void) | null = null;
  lastChallenge: ReturnType<typeof makeChallenge> | null = null;
  terminate = vi.fn();
  postMessage = vi.fn((data: ReturnType<typeof makeChallenge>) => {
    this.lastChallenge = data;
  });
  constructor() {
    FakeWorker.instances.push(this);
  }
  solve(override?: ReturnType<typeof makeChallenge>) {
    const target = override ?? this.lastChallenge ?? makeChallenge('one');
    this.onmessage?.({ data: { challenge: target, solution: { counter: 1, derivedKey: '000' } } });
  }
}

function setup(ttlSeconds = 120) {
  FakeWorker.instances = [];
  vi.stubGlobal('Worker', FakeWorker);
  let seq = 0;
  const fetch = vi.fn().mockImplementation(async () => {
    seq += 1;
    const item = makeChallenge(`jti-${seq}`, ttlSeconds);
    return { ok: true, json: async () => item };
  });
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
  expect(session.take()).toMatchObject({
    challenge: { parameters: { data: { jti: 'jti-1' } } },
    solution: { counter: 1 },
  });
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

it('TC-736: tự gia hạn ngầm trước khi hết TTL, giữ trạng thái ready và cấp jti mới sau mốc 120s', async () => {
  vi.useFakeTimers();
  const { session, changed, fetch } = setup(120);
  await session.start();
  FakeWorker.instances[0]!.solve();
  expect(changed).toHaveBeenLastCalledWith('ready');
  changed.mockClear();

  await vi.advanceTimersByTimeAsync(100_000);
  expect(fetch).toHaveBeenCalledTimes(2);
  expect(FakeWorker.instances).toHaveLength(2);
  expect(changed).not.toHaveBeenCalledWith('loading');
  expect(changed).not.toHaveBeenCalledWith('error');

  FakeWorker.instances[1]!.solve();
  await vi.advanceTimersByTimeAsync(25_000);
  expect(changed).not.toHaveBeenCalledWith('error');
  const proof = session.take();
  expect(proof?.challenge.parameters.data?.jti).toBe('jti-2');
  session.dispose();
});

it('TC-736: gia hạn ngầm lỗi 503 không lặp vô hạn; hết hạn proof cũ chuyển error và bỏ kết quả worker muộn', async () => {
  vi.useFakeTimers();
  const { session, changed, fetch } = setup(120);
  await session.start();
  FakeWorker.instances[0]!.solve();
  changed.mockClear();

  fetch.mockResolvedValueOnce({ ok: false, status: 503, json: async () => ({}) });
  await vi.advanceTimersByTimeAsync(100_000);
  expect(fetch).toHaveBeenCalledTimes(2);
  expect(changed).not.toHaveBeenCalledWith('error');

  await vi.advanceTimersByTimeAsync(20_001);
  expect(fetch).toHaveBeenCalledTimes(2);
  expect(session.take()).toBeNull();
  expect(changed).toHaveBeenLastCalledWith('error');

  await vi.advanceTimersByTimeAsync(120_000);
  expect(fetch).toHaveBeenCalledTimes(2);

  const count = changed.mock.calls.length;
  FakeWorker.instances[0]!.solve();
  expect(changed).toHaveBeenCalledTimes(count);
  session.dispose();
});

it('TC-736: dispose hủy sạch timer gia hạn và không gọi fetch thêm', async () => {
  vi.useFakeTimers();
  const { session, fetch } = setup(120);
  await session.start();
  FakeWorker.instances[0]!.solve();
  session.dispose();
  await vi.advanceTimersByTimeAsync(240_000);
  expect(fetch).toHaveBeenCalledTimes(1);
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
  late({ data: { challenge: makeChallenge('one'), solution: { counter: 1, derivedKey: '000' } } });
  expect(session.take()).toBeNull();
  session.dispose();
});

it('TC-736: TTL dưới 2 giây không tự gia hạn lặp và hết hạn chuyển error', async () => {
  vi.useFakeTimers();
  const { session, changed, fetch } = setup(1);
  await session.start();
  FakeWorker.instances[0]!.solve();
  await vi.advanceTimersByTimeAsync(1_001);
  expect(fetch).toHaveBeenCalledTimes(1);
  expect(session.take()).toBeNull();
  expect(changed).toHaveBeenLastCalledWith('error');
  session.dispose();
});

it('TC-736: tối đa 3 lần tự gia hạn ngầm mỗi phiên, hết lần cuối chuyển error', async () => {
  vi.useFakeTimers();
  const { session, changed, fetch } = setup(120);
  await session.start();
  FakeWorker.instances[0]!.solve();
  for (let i = 1; i <= 3; i += 1) {
    await vi.advanceTimersByTimeAsync(100_000);
    expect(fetch).toHaveBeenCalledTimes(i + 1);
    FakeWorker.instances[i]!.solve();
  }
  await vi.advanceTimersByTimeAsync(120_001);
  expect(fetch).toHaveBeenCalledTimes(4);
  expect(session.take()).toBeNull();
  expect(changed).toHaveBeenLastCalledWith('error');
  session.dispose();
});

it('TC-736: tab ẩn hoãn gia hạn ngầm, quay lại tab tự gia hạn 1 lần và dispose gỡ sạch listener', async () => {
  vi.useFakeTimers();
  const listeners = new Set<() => void>();
  const fakeDoc = {
    hidden: true,
    addEventListener: vi.fn((_name: string, fn: () => void) => listeners.add(fn)),
    removeEventListener: vi.fn((_name: string, fn: () => void) => listeners.delete(fn)),
  };
  vi.stubGlobal('document', fakeDoc);
  const { session, changed, fetch } = setup(120);
  await session.start();
  FakeWorker.instances[0]!.solve();
  await vi.advanceTimersByTimeAsync(100_000);
  expect(fetch).toHaveBeenCalledTimes(1);
  expect(listeners.size).toBe(1);

  await vi.advanceTimersByTimeAsync(20_001);
  expect(changed).toHaveBeenLastCalledWith('loading');
  expect(changed).not.toHaveBeenCalledWith('error');

  fakeDoc.hidden = false;
  listeners.forEach((fn) => fn());
  await vi.advanceTimersByTimeAsync(0);
  expect(fetch).toHaveBeenCalledTimes(2);
  FakeWorker.instances[1]!.solve();
  expect(changed).toHaveBeenLastCalledWith('ready');

  fakeDoc.hidden = true;
  await vi.advanceTimersByTimeAsync(100_000);
  expect(listeners.size).toBe(1);
  session.dispose();
  expect(listeners.size).toBe(0);
  expect(fakeDoc.removeEventListener).toHaveBeenCalled();
});
