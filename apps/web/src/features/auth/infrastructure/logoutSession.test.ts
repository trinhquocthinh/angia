import createClient from 'openapi-fetch';
import { describe, expect, it, vi } from 'vitest';
import type { paths } from '@src/shared/api/schema.gen';
import { logoutSession } from './logoutSession';

const clearPush = vi.hoisted(() => vi.fn(async () => undefined));
vi.mock('@src/features/pushSubscriptions/infrastructure/clearBrowserPushNotifications', () => ({
  clearBrowserPushNotifications: clearPush,
}));

describe('Đăng xuất bằng phiên bảo mật hiện tại', () => {
  it.each([204, 401])('%s: hoàn tất đăng xuất, gửi CSRF và cookie cùng origin', async (status) => {
    const requests: Request[] = [];
    const client = createClient<paths>({
      baseUrl: 'http://localhost',
      credentials: 'same-origin',
      fetch: async (request) => {
        requests.push(request);
        return status === 204
          ? new Response(null, { status })
          : Response.json({ error: { code: 'ERR_UNAUTHENTICATED', message: '' } }, { status });
      },
    });
    await logoutSession('csrf-session', client);
    expect(requests[0]?.method).toBe('POST');
    expect(new URL(requests[0]!.url).pathname).toBe('/api/auth/logout');
    expect(requests[0]?.headers.get('X-CSRF-Token')).toBe('csrf-session');
    expect(requests[0]?.credentials).toBe('same-origin');
  });
  it('403: báo lỗi, không giả lập đã đăng xuất', async () => {
    const client = createClient<paths>({
      baseUrl: 'http://localhost',
      fetch: async () =>
        Response.json({ error: { code: 'ERR_FORBIDDEN', message: 'Internal' } }, { status: 403 }),
    });
    await expect(logoutSession('csrf', client)).rejects.toThrow('Không thể đăng xuất');
  });
  it('thiếu CSRF: không gửi HTTP', async () => {
    const requests: Request[] = [];
    const client = createClient<paths>({
      baseUrl: 'http://localhost',
      fetch: async (request) => {
        requests.push(request);
        return new Response(null, { status: 204 });
      },
    });
    await expect(logoutSession('', client)).rejects.toThrow();
    expect(requests).toHaveLength(0);
  });
  it('giữ lại cỡ chữ lớn và nền sau khi máy chủ xóa storage (BR-089)', async () => {
    const store = new Map([
      ['angia-large-text', 'true'],
      ['angia-theme', 'dark'],
      ['khac', 'x'],
    ]);
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => void store.set(k, v),
      clear: () => store.clear(),
    });
    const client = createClient<paths>({
      baseUrl: 'http://localhost',
      fetch: async () => {
        localStorage.clear(); // giả lập Clear-Site-Data: "storage"
        return new Response(null, { status: 204 });
      },
    });
    await logoutSession('csrf', client);
    expect(Object.fromEntries(store)).toEqual({ 'angia-large-text': 'true', 'angia-theme': 'dark' });
    vi.unstubAllGlobals();
  });
  it('dọn thông báo push treo (service worker đã bị Clear-Site-Data gỡ): vẫn hoàn tất đăng xuất', async () => {
    vi.useFakeTimers();
    clearPush.mockReturnValueOnce(new Promise<undefined>(() => undefined));
    const client = createClient<paths>({
      baseUrl: 'http://localhost',
      fetch: async () => new Response(null, { status: 204 }),
    });
    let settled = false;
    const done = logoutSession('csrf', client).then(() => (settled = true));
    await vi.advanceTimersByTimeAsync(5_000);
    expect(settled).toBe(true);
    await done;
    vi.useRealTimers();
  });
  it('máy chủ không phản hồi: hủy yêu cầu và báo lỗi thay vì kẹt', async () => {
    vi.useFakeTimers();
    const client = createClient<paths>({
      baseUrl: 'http://localhost',
      fetch: (request) =>
        new Promise<Response>((_, reject) =>
          request.signal.addEventListener('abort', () => reject(request.signal.reason)),
        ),
    });
    const result = logoutSession('csrf', client).catch((error: unknown) => error);
    await vi.advanceTimersByTimeAsync(20_000);
    expect(await result).toEqual(
      expect.objectContaining({ message: 'Không thể đăng xuất. Vui lòng thử lại.' }),
    );
    vi.useRealTimers();
  });
});
