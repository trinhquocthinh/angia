import { Hono } from 'hono';
import { describe, expect, it } from 'vitest';
import {
  clearPendingInviteCookie,
  readPendingInviteCookie,
  writePendingInviteCookie,
} from './pendingInviteCookies.js';

const settings = { secret: 'test-secret-for-pending-invite-cookie-32b', secure: true };

describe('SPEC-060a / SPEC-088 — pendingInviteCookies AES-256-GCM + HKDF riêng', () => {
  it('mã hóa xác thực và giải mã đúng family và profile_link với HttpOnly, Secure, SameSite=Lax, Path=/api/auth/google', async () => {
    const app = new Hono();
    let now = new Date('2026-12-11T00:00:00.000Z');
    app.post('/set', (c) => {
      writePendingInviteCookie(c, { kind: 'profile_link', token: 'v1.sample_token' }, settings, () => now);
      return c.body(null, 204);
    });
    app.get('/get', (c) => c.json({ pending: readPendingInviteCookie(c, settings, () => now) }));
    app.post('/clear', (c) => {
      clearPendingInviteCookie(c, settings);
      return c.body(null, 204);
    });

    const setRes = await app.request('/set', { method: 'POST' });
    const setCookie = setRes.headers.get('set-cookie') ?? '';
    expect(setCookie).toContain('angia_pending_invite=');
    expect(setCookie).toContain('HttpOnly');
    expect(setCookie).toContain('Secure');
    expect(setCookie).toContain('SameSite=Lax');
    expect(setCookie).toContain('Path=/api/auth/google');
    expect(setCookie).not.toContain('v1.sample_token');

    const cookiePair = setCookie.split(';')[0]!;
    const okRes = await app.request('/get', { headers: { Cookie: cookiePair } });
    expect(await okRes.json()).toEqual({ pending: { kind: 'profile_link', token: 'v1.sample_token' } });

    // Hết hạn 15 phút -> fail-closed null.
    now = new Date('2026-12-11T00:15:01.000Z');
    const expiredRes = await app.request('/get', { headers: { Cookie: cookiePair } });
    expect(await expiredRes.json()).toEqual({ pending: null });

    // Sai chữ ký / bị sửa -> null.
    now = new Date('2026-12-11T00:01:00.000Z');
    const tampered = `${cookiePair.slice(0, -2)}AA`;
    const tamperedRes = await app.request('/get', { headers: { Cookie: tampered } });
    expect(await tamperedRes.json()).toEqual({ pending: null });

    const clearRes = await app.request('/clear', { method: 'POST' });
    expect(clearRes.headers.get('set-cookie')).toContain('Max-Age=0');
  });
});
