import { OpenAPIHono } from '@hono/zod-openapi';
import { describe, expect, it } from 'vitest';
import type { AppEnv } from '@src/shared/http/AppEnv.js';
import { registerPendingInviteRoutes } from './registerPendingInviteRoutes.js';

function createTestApp(now = () => new Date('2026-12-11T00:00:00Z')) {
  const app = new OpenAPIHono<AppEnv>();
  registerPendingInviteRoutes(app, {
    appBaseUrl: 'https://angia.example',
    cookies: { secret: 'pending-invite-route-test-secret-32-chars', secure: true },
    rateLimit: {
      store: { increment: async () => 1, read: async () => 0 },
      keyHasher: (_kind, key) => String(key),
      now: () => now().getTime(),
    },
    clientIp: () => '127.0.0.1',
    now,
  });
  return app;
}

describe('SPEC-060a/SPEC-088: route cookie bảo toàn lời mời xuyên Google OAuth', () => {
  it('POST → GET → DELETE hoạt động với Origin hợp lệ, no-store và HttpOnly', async () => {
    let current = new Date('2026-12-11T00:00:00Z');
    const app = createTestApp(() => current);
    const saved = await app.request('/api/auth/google/pending-invite', {
      method: 'POST',
      headers: { origin: 'https://angia.example', 'content-type': 'application/json' },
      body: JSON.stringify({ kind: 'profile_link', token: 'v1.secret-token' }),
    });
    expect(saved.status).toBe(204);
    expect(saved.headers.get('cache-control')).toBe('no-store');
    const setCookie = saved.headers.get('set-cookie') ?? '';
    expect(setCookie).toContain('angia_pending_invite=');
    expect(setCookie).toContain('HttpOnly');
    expect(setCookie).toContain('Secure');
    expect(setCookie).toContain('SameSite=Lax');
    expect(setCookie).toContain('Path=/api/auth/google');
    const cookieHeader = setCookie.split(';')[0]!;

    const read = await app.request('/api/auth/google/pending-invite', {
      headers: { cookie: cookieHeader },
    });
    expect(read.status).toBe(200);
    expect(read.headers.get('cache-control')).toBe('no-store');
    expect(await read.json()).toEqual({ pending: { kind: 'profile_link', token: 'v1.secret-token' } });

    current = new Date('2026-12-11T00:16:00Z');
    const expired = await app.request('/api/auth/google/pending-invite', {
      headers: { cookie: cookieHeader },
    });
    expect(await expired.json()).toEqual({ pending: null });

    const deleted = await app.request('/api/auth/google/pending-invite', {
      method: 'DELETE',
      headers: { origin: 'https://angia.example' },
    });
    expect(deleted.status).toBe(204);
    expect(deleted.headers.get('set-cookie')).toContain('Max-Age=0');
  });

  it('chặn Origin sai hoặc Content-Type khác JSON bằng 403', async () => {
    const app = createTestApp();
    const badOrigin = await app.request('/api/auth/google/pending-invite', {
      method: 'POST',
      headers: { origin: 'https://evil.example', 'content-type': 'application/json' },
      body: JSON.stringify({ kind: 'family', token: 'abc' }),
    });
    expect(badOrigin.status).toBe(403);
    const badType = await app.request('/api/auth/google/pending-invite', {
      method: 'POST',
      headers: { origin: 'https://angia.example', 'content-type': 'text/plain' },
      body: '{}',
    });
    expect(badType.status).toBe(403);
  });
});
