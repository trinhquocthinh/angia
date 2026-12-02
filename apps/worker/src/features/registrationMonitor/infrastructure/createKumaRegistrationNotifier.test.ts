import { expect, it, vi } from 'vitest';
import { createKumaRegistrationNotifier } from './createKumaRegistrationNotifier.js';
const url = 'https://kuma.internal/api/push/secret';
it.each(['up', 'down'] as const)('gửi %s với timeout 5 giây và không theo redirect', async (status) => {
  const timeout = vi.spyOn(AbortSignal, 'timeout');
  const fetcher = vi.fn<typeof fetch>(async () => new Response(JSON.stringify({ ok: true })));
  await createKumaRegistrationNotifier(url, fetcher).push(status);
  const [target, options] = fetcher.mock.calls[0] ?? [];
  expect(String(target)).toContain(`status=${status}`);
  expect(options).toMatchObject({ redirect: 'error', signal: expect.any(AbortSignal) });
  expect(timeout).toHaveBeenCalledWith(5_000);
  timeout.mockRestore();
});
it.each([new Response('{}', { status: 500 }), new Response('{"ok":false}'), new Response('invalid')])(
  'từ chối phản hồi thất bại và không lộ URL',
  async (response) => {
    const fetcher = vi.fn(async () => response);
    await expect(createKumaRegistrationNotifier(url, fetcher).push('up')).rejects.toThrow(
      /^registration_notification_failed$/,
    );
  },
);
it('che lỗi kết nối chứa URL và token', async () => {
  const fetcher = vi.fn(async () => {
    throw new Error(url);
  });
  await expect(createKumaRegistrationNotifier(url, fetcher).push('up')).rejects.toThrow(
    /^registration_notification_failed$/,
  );
});
