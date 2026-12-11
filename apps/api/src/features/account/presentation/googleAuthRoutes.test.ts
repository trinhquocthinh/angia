import { describe, expect, it, vi } from 'vitest';
import { createApp } from '@src/createApp.js';
import { createStubAccountDeps } from '@src/shared/test/createStubAccountDeps.js';
import { createStubAiBudgetDeps } from '@src/shared/test/createStubAiBudgetDeps.js';
import { createStubAuthDeps } from '@src/shared/test/createStubAuthDeps.js';
import { createStubDocumentDeps } from '@src/shared/test/createStubDocumentDeps.js';
import { createStubProfileDeps } from '@src/shared/test/createStubProfileDeps.js';
import { createStubProfileLinkDeps } from '@src/shared/test/createStubProfileLinkDeps.js';
import { createStubReviewDeps } from '@src/shared/test/createStubReviewDeps.js';
import { createFakeFamilyAdminRepository } from '@src/shared/test/createFakeFamilyAdminRepository.js';
import { TEST_COOKIE_SECRET } from '@src/shared/test/seedAuthFixtures.js';
import type { GoogleIdentityStore } from '../application/googleAuthPorts.js';

const legalIds = {
  termsVersionId: '0199bc85-8918-7000-8000-000000000001',
  privacyVersionId: '0199bc85-8918-7000-8000-000000000002',
};

const legalDoc = <K extends 'terms' | 'privacy'>(id: string, kind: K, url: string) => ({
  id,
  kind,
  version: '1',
  publishedAt: '2026-11-01T00:00:00Z',
  material: true,
  url,
});

const completeBody = (displayName = 'Cô Lan') =>
  JSON.stringify({ displayName, ageConfirmed: true, legalAcceptance: legalIds });

function setup(options?: {
  googleOidcConfigured?: boolean;
  findOrLink?: GoogleIdentityStore['findOrLink'];
  register?: GoogleIdentityStore['register'];
  acceptedLegal?: boolean;
  isOpen?: boolean;
  withoutSecurity?: boolean;
  now?: () => Date;
}) {
  const stubAccount = createStubAccountDeps();
  if (options?.withoutSecurity) delete stubAccount.registrationSecurity;
  const stubAuth = createStubAuthDeps();
  const app = createApp({
    ...createStubReviewDeps(),
    familyAdmin: createFakeFamilyAdminRepository().repository,
    aiBudget: createStubAiBudgetDeps(),
    healthProbes: { db: async () => undefined, storage: async () => undefined },
    profiles: createStubProfileDeps(),
    profileLinks: createStubProfileLinkDeps(),
    documents: createStubDocumentDeps(),
    legal: {
      current: async () => ({
        terms: legalDoc(legalIds.termsVersionId, 'terms', '/terms'),
        privacy: legalDoc(legalIds.privacyVersionId, 'privacy', '/privacy'),
      }),
      status: async () => ({
        accepted: options?.acceptedLegal ?? true,
        missingDocuments: false,
        pending: [],
      }),
      accept: async () => ({ ok: true as const, current: legalIds }),
    },
    auth: {
      ...stubAuth,
      cookieSecret: TEST_COOKIE_SECRET,
      login: {
        ...stubAuth.login,
        sessions: {
          ...stubAuth.login.sessions,
          create: vi.fn(async () => ({ id: 'sess-google-1' })),
        },
      },
    },
    account: {
      ...stubAccount,
      ...(options?.now ? { now: options.now } : {}),
      gate: { isOpen: async () => options?.isOpen ?? true },
      legalVersions: { current: async () => legalIds },
      sessions: {
        ...stubAccount.sessions,
        create: vi.fn(async () => ({ id: 'sess-google-1' })),
      },
      googleOidc:
        options?.googleOidcConfigured === false
          ? null
          : {
              createAuthorizationRequest: vi.fn(async () => ({
                url: new URL('https://accounts.google.com/o/oauth2/v2/auth?state=g-state'),
                pending: { state: 'g-state', codeVerifier: 'g-ver', nonce: 'g-nonce' },
              })),
              exchangeCode: vi.fn(async () => ({
                subject: 'g-sub-1',
                email: 'lan@gmail.com',
                emailVerified: true,
                name: 'Cô Lan',
                groups: [],
              })),
            },
      googleAccounts: {
        findOrLink:
          options?.findOrLink ?? vi.fn(async () => ({ kind: 'matched' as const, accountId: 'acc-1' })),
        register:
          options?.register ??
          vi.fn(async () => ({
            ok: true as const,
            account: { id: 'acc-new', displayName: 'Cô Lan', familyId: null },
          })),
      },
    },
  });
  return app;
}

const cookiePairs = (res: Response) =>
  res.headers
    .getSetCookie()
    .map((header) => header.split(';')[0] ?? '')
    .filter(Boolean)
    .join('; ');

describe('Routes /api/auth/google/*', () => {
  it('Google pending hợp lệ nhưng thiếu quota dependency phải trả 503', async () => {
    const register = vi.fn();
    const app = setup({ withoutSecurity: true, findOrLink: async () => ({ kind: 'not_found' }), register });
    const login = await app.request('/api/auth/google/login');
    const pending = await app.request('/api/auth/google/callback?code=c&state=g-state', {
      headers: { cookie: cookiePairs(login) },
    });
    const response = await app.request('/api/auth/google/complete', {
      method: 'POST',
      headers: {
        origin: 'https://angia.test',
        'content-type': 'application/json',
        cookie: cookiePairs(pending),
      },
      body: JSON.stringify({ displayName: 'Lan', ageConfirmed: true, legalAcceptance: legalIds }),
    });
    expect(response.status).toBe(503);
    expect(register).not.toHaveBeenCalled();
    expect(response.headers.get('set-cookie')).toBeNull();
  });
  it('GET /api/auth/google/login chuyển hướng Google khi đã cấu hình, về /login?error=auth khi chưa cấu hình', async () => {
    const unconfigured = await setup({ googleOidcConfigured: false }).request('/api/auth/google/login');
    expect(unconfigured.status).toBe(302);
    expect(unconfigured.headers.get('location')).toBe('/login?error=auth');

    const ok = await setup().request('/api/auth/google/login');
    expect(ok.status).toBe(302);
    expect(ok.headers.get('location')).toContain('https://accounts.google.com');
    expect(ok.headers.get('set-cookie')).toContain('angia_google_oidc=');
  });

  it('callback đăng nhập thành công đặt angia_session và chuyển / hoặc /account/legal-update', async () => {
    const app = setup({ acceptedLegal: false });
    const loginRes = await app.request('/api/auth/google/login');
    const cbRes = await app.request('/api/auth/google/callback?code=c&state=g-state', {
      headers: { cookie: cookiePairs(loginRes) },
    });
    expect(cbRes.status).toBe(302);
    expect(cbRes.headers.get('location')).toBe('/account/legal-update');
    expect(cbRes.headers.get('set-cookie')).toContain('angia_session=');
  });

  it('callback tài khoản bị khoá chuyển /login?error=locked', async () => {
    const app = setup({ findOrLink: async () => ({ kind: 'locked' }) });
    const loginRes = await app.request('/api/auth/google/login');
    const cbRes = await app.request('/api/auth/google/callback?code=c&state=g-state', {
      headers: { cookie: cookiePairs(loginRes) },
    });
    expect(cbRes.status).toBe(302);
    expect(cbRes.headers.get('location')).toBe('/login?error=locked');
    expect(cbRes.headers.getSetCookie().join(';')).toContain('angia_pending_invite=; Max-Age=0');
  });
  it('luồng tài khoản mới: callback → /register/google → GET pending → POST complete trả 201 và đặt session', async () => {
    const app = setup({ findOrLink: async () => ({ kind: 'not_found' }) });
    const loginRes = await app.request('/api/auth/google/login');
    const cbRes = await app.request('/api/auth/google/callback?code=c&state=g-state', {
      headers: { cookie: cookiePairs(loginRes) },
    });
    expect(cbRes.status).toBe(302);
    expect(cbRes.headers.get('location')).toBe('/register/google');
    const signupCookie = cookiePairs(cbRes);

    const pendingRes = await app.request('/api/auth/google/pending', {
      headers: { cookie: signupCookie },
    });
    expect(pendingRes.status).toBe(200);
    expect(await pendingRes.json()).toEqual({ email: 'lan@gmail.com', displayName: 'Cô Lan' });

    const completeRes = await app.request('/api/auth/google/complete', {
      method: 'POST',
      headers: { cookie: signupCookie, origin: 'https://angia.test', 'content-type': 'application/json' },
      body: completeBody(),
    });
    expect(completeRes.status).toBe(201);
    expect(await completeRes.json()).toMatchObject({
      account: { id: 'acc-new', displayName: 'Cô Lan', familyId: null },
      session: { csrfToken: expect.any(String), expiresAt: expect.any(String) },
    });
    expect(completeRes.headers.get('set-cookie')).toContain('angia_session=');
  });

  it('GET pending / POST complete thiếu cookie trả 401 ERR_UNAUTHENTICATED', async () => {
    const app = setup();
    expect((await app.request('/api/auth/google/pending')).status).toBe(401);
    const complete = await app.request('/api/auth/google/complete', {
      method: 'POST',
      headers: { origin: 'https://angia.test', 'content-type': 'application/json' },
      body: completeBody('Lan'),
    });
    expect(complete.status).toBe(401);
  });

  it('từ chối cookie OIDC quá 10 phút trên /callback và cookie signup quá 15 phút trên /pending, /complete', async () => {
    let nowMs = Date.UTC(2026, 11, 10, 0, 0, 0);
    const app = setup({ findOrLink: async () => ({ kind: 'not_found' }), now: () => new Date(nowMs) });

    const loginRes = await app.request('/api/auth/google/login');
    const oidcCookie = cookiePairs(loginRes);
    nowMs += 10 * 60 * 1000;
    const expiredCb = await app.request('/api/auth/google/callback?code=c&state=g-state', {
      headers: { cookie: oidcCookie },
    });
    expect(expiredCb.status).toBe(302);
    expect(expiredCb.headers.get('location')).toBe('/login?error=auth');
    expect(expiredCb.headers.getSetCookie().join(';')).toContain('angia_pending_invite=; Max-Age=0');

    const freshLogin = await app.request('/api/auth/google/login');
    const freshCb = await app.request('/api/auth/google/callback?code=c&state=g-state', {
      headers: { cookie: cookiePairs(freshLogin) },
    });
    expect(freshCb.headers.get('location')).toBe('/register/google');
    const signupCookie = cookiePairs(freshCb);

    nowMs += 15 * 60 * 1000;
    const expiredPending = await app.request('/api/auth/google/pending', {
      headers: { cookie: signupCookie },
    });
    expect(expiredPending.status).toBe(401);
    expect(await expiredPending.json()).toMatchObject({ error: { code: 'ERR_UNAUTHENTICATED' } });

    const expiredComplete = await app.request('/api/auth/google/complete', {
      method: 'POST',
      headers: { cookie: signupCookie, origin: 'https://angia.test', 'content-type': 'application/json' },
      body: completeBody(),
    });
    expect(expiredComplete.status).toBe(401);
    expect(await expiredComplete.json()).toMatchObject({ error: { code: 'ERR_UNAUTHENTICATED' } });
  });
});
