import { afterEach, expect, it, vi } from 'vitest';
import { completeAccountAccess } from './completeAccountAccess';

const REMINDER_PATH = '/reminders/0199bc85-8918-7000-8000-000000000030';

afterEach(() => vi.unstubAllGlobals());

function createStorage(initial?: Record<string, string>) {
  const map = new Map(Object.entries(initial ?? {}));
  return {
    getItem: (key: string) => map.get(key) ?? null,
    setItem: (key: string, value: string) => map.set(key, value),
    removeItem: (key: string) => map.delete(key),
    has: (key: string) => map.has(key),
  };
}

it('chờ invalidate phiên hoàn tất trước khi điều hướng replace về trang chủ', async () => {
  vi.stubGlobal('sessionStorage', createStorage());
  let release!: () => void;
  const invalidate = vi.fn(
    () =>
      new Promise<void>((resolve) => {
        release = resolve;
      }),
  );
  const navigate = vi.fn(async () => undefined);
  const completed = completeAccountAccess(invalidate, navigate);
  expect(invalidate).toHaveBeenCalledWith({ queryKey: ['current-session'] });
  expect(navigate).not.toHaveBeenCalled();
  release();
  await completed;
  expect(navigate).toHaveBeenCalledWith({ to: '/', replace: true });
});

it('TC-346: giữ và quay lại đường dẫn lời nhắc hợp lệ sau đăng nhập rồi xóa khỏi sessionStorage', async () => {
  const storage = createStorage({ 'angia.returnTo': REMINDER_PATH });
  vi.stubGlobal('sessionStorage', storage);
  const invalidate = vi.fn(async () => undefined);
  const navigate = vi.fn(async () => undefined);
  await completeAccountAccess(invalidate, navigate);
  expect(navigate).toHaveBeenCalledWith({ to: REMINDER_PATH, replace: true });
  expect(storage.has('angia.returnTo')).toBe(false);
});

it.each(['https://evil.test/reminders/1', '//evil.test', '/reminders/khong-hop-le'])(
  'TC-346: bỏ qua returnTo không hợp lệ (%s) và quay về trang chủ',
  async (invalid) => {
    const storage = createStorage({ 'angia.returnTo': invalid });
    vi.stubGlobal('sessionStorage', storage);
    const invalidate = vi.fn(async () => undefined);
    const navigate = vi.fn(async () => undefined);
    await completeAccountAccess(invalidate, navigate);
    expect(navigate).toHaveBeenCalledWith({ to: '/', replace: true });
    expect(storage.has('angia.returnTo')).toBe(false);
  },
);
