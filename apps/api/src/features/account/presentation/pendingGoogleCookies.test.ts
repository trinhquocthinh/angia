import { Hono } from 'hono';
import { setSignedCookie } from 'hono/cookie';
import { describe, expect, it } from 'vitest';
import { deriveDomainSecretString } from '@src/shared/crypto/deriveDomainSecret.js';
import { TEST_COOKIE_SECRET } from '@src/shared/test/seedAuthFixtures.js';
import {
  readPendingGoogleSignup,
  takePendingGoogleOidc,
  writePendingGoogleOidc,
  writePendingGoogleSignup,
} from './pendingGoogleCookies.js';

const GOOGLE_COOKIE_INFO = 'angia:google-cookie:v1';
const SETTINGS = { secret: TEST_COOKIE_SECRET, secure: true };
const SAMPLE_OIDC = { state: 'st-1', codeVerifier: 'ver-1', nonce: 'non-1' };
const SAMPLE_SIGNUP = {
  googleSubject: 'g-sub-1',
  email: 'lan@gmail.com',
  displayName: 'Cô Lan',
};
const BASE_TIME = Date.UTC(2026, 11, 10, 0, 0, 0);

function cookiePair(res: Response, name: string): string {
  const header = res.headers.getSetCookie().find((h) => h.startsWith(`${name}=`));
  return header ? (header.split(';')[0] ?? '') : '';
}

function cookieValue(res: Response, name: string): string {
  const pair = cookiePair(res, name);
  return pair.slice(name.length + 1);
}

function createHarness(initialMs = BASE_TIME) {
  let currentMs = initialMs;
  const now = () => new Date(currentMs);
  const app = new Hono();

  app.post('/write-oidc', async (c) => {
    await writePendingGoogleOidc(c, SAMPLE_OIDC, SETTINGS, now);
    return c.body(null, 204);
  });
  app.post('/take-oidc', async (c) => {
    const data = await takePendingGoogleOidc(c, SETTINGS, now);
    return c.json({ data });
  });
  app.post('/write-signup', async (c) => {
    await writePendingGoogleSignup(c, SAMPLE_SIGNUP, SETTINGS, now);
    return c.body(null, 204);
  });
  app.post('/read-signup', async (c) => {
    const data = await readPendingGoogleSignup(c, SETTINGS, now);
    return c.json({ data });
  });
  app.post('/forge', async (c) => {
    const body = (await c.req.json()) as { name: string; payload: unknown };
    const key = deriveDomainSecretString(SETTINGS.secret, GOOGLE_COOKIE_INFO);
    await setSignedCookie(c, body.name, JSON.stringify(body.payload), key, {
      path: '/api/auth/google',
      httpOnly: true,
      secure: SETTINGS.secure,
      sameSite: 'Lax',
      maxAge: 900,
    });
    return c.body(null, 204);
  });

  return {
    app,
    setNow: (ms: number) => {
      currentMs = ms;
    },
  };
}

describe('pendingGoogleCookies — exp server-side và purpose chống đánh tráo', () => {
  it('OIDC cookie đặt đủ cờ bảo mật, hợp lệ trước 10 phút, từ chối và vẫn xoá từ mốc +10 phút', async () => {
    const { app, setNow } = createHarness();
    const writeRes = await app.request('/write-oidc', { method: 'POST' });
    const setCookie = writeRes.headers.getSetCookie()[0] ?? '';
    expect(setCookie).toContain('angia_google_oidc=');
    expect(setCookie).toContain('HttpOnly');
    expect(setCookie).toContain('Secure');
    expect(setCookie).toContain('SameSite=Lax');
    expect(setCookie).toContain('Path=/api/auth/google');
    expect(setCookie).toContain('Max-Age=600');

    const pair = cookiePair(writeRes, 'angia_google_oidc');
    setNow(BASE_TIME + 10 * 60 * 1000 - 1);
    const beforeRes = await app.request('/take-oidc', { method: 'POST', headers: { cookie: pair } });
    const beforeBody = (await beforeRes.json()) as { data: Record<string, unknown> | null };
    expect(beforeBody.data).toEqual(SAMPLE_OIDC);
    expect(Object.keys(beforeBody.data ?? {}).sort()).toEqual(['codeVerifier', 'nonce', 'state']);
    expect(beforeRes.headers.get('set-cookie')).toContain('Max-Age=0');

    setNow(BASE_TIME + 10 * 60 * 1000);
    const exactRes = await app.request('/take-oidc', { method: 'POST', headers: { cookie: pair } });
    expect(await exactRes.json()).toEqual({ data: null });
    expect(exactRes.headers.get('set-cookie')).toContain('Max-Age=0');

    setNow(BASE_TIME + 10 * 60 * 1000 + 1);
    const pastRes = await app.request('/take-oidc', { method: 'POST', headers: { cookie: pair } });
    expect(await pastRes.json()).toEqual({ data: null });
    expect(pastRes.headers.get('set-cookie')).toContain('Max-Age=0');
  });

  it('Signup cookie đặt Max-Age=900, hợp lệ trước 15 phút, từ chối từ mốc +15 phút và không lộ exp/purpose', async () => {
    const { app, setNow } = createHarness();
    const writeRes = await app.request('/write-signup', { method: 'POST' });
    const setCookie = writeRes.headers.getSetCookie()[0] ?? '';
    expect(setCookie).toContain('angia_google_signup=');
    expect(setCookie).toContain('HttpOnly');
    expect(setCookie).toContain('Secure');
    expect(setCookie).toContain('SameSite=Lax');
    expect(setCookie).toContain('Path=/api/auth/google');
    expect(setCookie).toContain('Max-Age=900');

    const pair = cookiePair(writeRes, 'angia_google_signup');
    setNow(BASE_TIME + 15 * 60 * 1000 - 1);
    const beforeRes = await app.request('/read-signup', { method: 'POST', headers: { cookie: pair } });
    const beforeBody = (await beforeRes.json()) as { data: Record<string, unknown> | null };
    expect(beforeBody.data).toEqual(SAMPLE_SIGNUP);
    expect(Object.keys(beforeBody.data ?? {}).sort()).toEqual(['displayName', 'email', 'googleSubject']);

    setNow(BASE_TIME + 15 * 60 * 1000);
    const exactRes = await app.request('/read-signup', { method: 'POST', headers: { cookie: pair } });
    expect(await exactRes.json()).toEqual({ data: null });

    setNow(BASE_TIME + 15 * 60 * 1000 + 1);
    const pastRes = await app.request('/read-signup', { method: 'POST', headers: { cookie: pair } });
    expect(await pastRes.json()).toEqual({ data: null });
  });

  it('từ chối cookie legacy thiếu exp hoặc thiếu purpose dù HMAC hợp lệ', async () => {
    const { app } = createHarness();
    const futureExp = BASE_TIME + 60_000;
    const cases: Array<{ name: string; endpoint: string; payload: unknown }> = [
      { name: 'angia_google_oidc', endpoint: '/take-oidc', payload: SAMPLE_OIDC },
      { name: 'angia_google_oidc', endpoint: '/take-oidc', payload: { ...SAMPLE_OIDC, exp: futureExp } },
      {
        name: 'angia_google_oidc',
        endpoint: '/take-oidc',
        payload: { ...SAMPLE_OIDC, purpose: 'google_oidc' },
      },
      { name: 'angia_google_signup', endpoint: '/read-signup', payload: SAMPLE_SIGNUP },
      {
        name: 'angia_google_signup',
        endpoint: '/read-signup',
        payload: { ...SAMPLE_SIGNUP, exp: futureExp },
      },
      {
        name: 'angia_google_signup',
        endpoint: '/read-signup',
        payload: { ...SAMPLE_SIGNUP, purpose: 'google_signup' },
      },
    ];

    for (const tc of cases) {
      const forged = await app.request('/forge', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ name: tc.name, payload: tc.payload }),
      });
      const res = await app.request(tc.endpoint, {
        method: 'POST',
        headers: { cookie: cookiePair(forged, tc.name) },
      });
      expect(await res.json()).toEqual({ data: null });
      if (tc.endpoint === '/take-oidc') {
        expect(res.headers.get('set-cookie')).toContain('Max-Age=0');
      }
    }
  });

  it('chống đánh tráo cookie giữa OIDC và signup cũng như payload sai purpose', async () => {
    const { app } = createHarness();
    const oidcRes = await app.request('/write-oidc', { method: 'POST' });
    const signupRes = await app.request('/write-signup', { method: 'POST' });
    const oidcVal = cookieValue(oidcRes, 'angia_google_oidc');
    const signupVal = cookieValue(signupRes, 'angia_google_signup');

    const swapToSignup = await app.request('/read-signup', {
      method: 'POST',
      headers: { cookie: `angia_google_signup=${oidcVal}` },
    });
    expect(await swapToSignup.json()).toEqual({ data: null });

    const swapToOidc = await app.request('/take-oidc', {
      method: 'POST',
      headers: { cookie: `angia_google_oidc=${signupVal}` },
    });
    expect(await swapToOidc.json()).toEqual({ data: null });
    expect(swapToOidc.headers.get('set-cookie')).toContain('Max-Age=0');

    const wrongSignupPurpose = await app.request('/forge', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        name: 'angia_google_signup',
        payload: { ...SAMPLE_SIGNUP, purpose: 'google_oidc', exp: BASE_TIME + 60_000 },
      }),
    });
    const wrongSignupRes = await app.request('/read-signup', {
      method: 'POST',
      headers: { cookie: cookiePair(wrongSignupPurpose, 'angia_google_signup') },
    });
    expect(await wrongSignupRes.json()).toEqual({ data: null });

    const wrongOidcPurpose = await app.request('/forge', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        name: 'angia_google_oidc',
        payload: { ...SAMPLE_OIDC, purpose: 'google_signup', exp: BASE_TIME + 60_000 },
      }),
    });
    const wrongOidcRes = await app.request('/take-oidc', {
      method: 'POST',
      headers: { cookie: cookiePair(wrongOidcPurpose, 'angia_google_oidc') },
    });
    expect(await wrongOidcRes.json()).toEqual({ data: null });
  });

  it('từ chối exp sai kiểu/giá trị không hợp lệ và chữ ký HMAC bị chỉnh sửa', async () => {
    const { app } = createHarness();
    for (const badExp of ['9999999999999', null, -1, 0, 1.5]) {
      const forgedSignup = await app.request('/forge', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          name: 'angia_google_signup',
          payload: { ...SAMPLE_SIGNUP, purpose: 'google_signup', exp: badExp },
        }),
      });
      const signupRes = await app.request('/read-signup', {
        method: 'POST',
        headers: { cookie: cookiePair(forgedSignup, 'angia_google_signup') },
      });
      expect(await signupRes.json()).toEqual({ data: null });
    }

    const writeRes = await app.request('/write-signup', { method: 'POST' });
    const rawVal = cookieValue(writeRes, 'angia_google_signup');
    const tamperedVal = `${rawVal.slice(0, -1)}${rawVal.endsWith('a') ? 'b' : 'a'}`;
    const tamperedRes = await app.request('/read-signup', {
      method: 'POST',
      headers: { cookie: `angia_google_signup=${tamperedVal}` },
    });
    expect(await tamperedRes.json()).toEqual({ data: null });
  });
});
