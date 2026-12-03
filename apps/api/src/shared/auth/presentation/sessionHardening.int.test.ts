import { randomUUID } from 'node:crypto';
import { serializeSigned } from 'hono/utils/cookie';
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '@src/createApp.js';
import { createDatabase } from '@src/shared/db/createDatabase.js';
import { createLegalRepository } from '@src/features/legal/infrastructure/createLegalRepository.js';
import { createFakeFamilyAdminRepository } from '@src/shared/test/createFakeFamilyAdminRepository.js';
import { createSilentLogger } from '@src/shared/test/createSilentLogger.js';
import { createStubAiBudgetDeps } from '@src/shared/test/createStubAiBudgetDeps.js';
import { createStubDocumentDeps } from '@src/shared/test/createStubDocumentDeps.js';
import { createStubProfileDeps } from '@src/shared/test/createStubProfileDeps.js';
import { createStubProfileLinkDeps } from '@src/shared/test/createStubProfileLinkDeps.js';
import { createStubReviewDeps } from '@src/shared/test/createStubReviewDeps.js';
import { seedAccount, seedSession, TEST_COOKIE_SECRET } from '@src/shared/test/seedAuthFixtures.js';
import { startMigratedTestDatabase } from '@src/shared/test/startMigratedTestDatabase.js';
import type { TestDatabase } from '@src/shared/test/startTestDatabase.js';
import { createAccountRepository } from '../infrastructure/createAccountRepository.js';
import { createSessionRepository } from '../infrastructure/createSessionRepository.js';

describe('TC-961 (SPEC-088, BR-089): __Host-angia_session, Clear-Site-Data và tách khóa cookie', () => {
  let db: TestDatabase;
  let owner: pg.Client;
  let pool: pg.Pool;
  let app: ReturnType<typeof createApp>;

  beforeAll(async () => {
    db = await startMigratedTestDatabase();
    owner = new pg.Client({ connectionString: db.ownerUrl });
    await owner.connect();
    pool = new pg.Pool({ connectionString: db.appUrl });
    const database = createDatabase(pool);
    app = createApp({
      profileLinks: createStubProfileLinkDeps(),
      documents: createStubDocumentDeps(),
      ...createStubReviewDeps(),
      legal: createLegalRepository(database),
      healthProbes: { db: () => Promise.resolve(), storage: () => Promise.resolve() },
      auth: {
        login: {
          oidc: {
            createAuthorizationRequest: () =>
              Promise.resolve({
                url: new URL('https://idp.test/authorize?state=s961'),
                pending: { state: 's961', codeVerifier: 'cv961', nonce: 'n961' },
              }),
            exchangeCode: () => Promise.resolve({ subject: 'sub-host-961', name: 'Cô Ba', groups: [] }),
          },
          accounts: createAccountRepository(database),
          sessions: createSessionRepository(database),
          adminGroupName: 'angia-admins',
          generateToken: () => `csrf-${randomUUID()}`,
          now: () => new Date(),
        },
        cookieSecret: TEST_COOKIE_SECRET,
        secureCookies: true,
        logger: createSilentLogger(),
      },
      profiles: createStubProfileDeps(),
      familyAdmin: createFakeFamilyAdminRepository().repository,
      aiBudget: createStubAiBudgetDeps(),
    });
  });

  afterAll(async () => {
    await pool?.end();
    await owner?.end();
    await db?.container.stop();
  });

  it('TC-961: secureCookies=true đặt __Host-angia_session, chặn tráo cookie và Clear-Site-Data khi đăng xuất', async () => {
    const loginRes = await app.request('/api/auth/login');
    const oidcCookie =
      loginRes.headers
        .getSetCookie()
        .find((entry) => entry.startsWith('angia_oidc='))
        ?.split(';')[0] ?? '';
    const cbRes = await app.request('/api/auth/callback?code=c&state=s961', {
      headers: { cookie: oidcCookie },
    });
    expect(cbRes.status).toBe(302);

    const setCookies = cbRes.headers.getSetCookie();
    const sessionHeader = setCookies.find((entry) => entry.startsWith('__Host-angia_session='));
    expect(sessionHeader).toBeDefined();
    expect(sessionHeader).toContain('Path=/');
    expect(sessionHeader).toContain('HttpOnly');
    expect(sessionHeader).toContain('Secure');
    expect(sessionHeader).toContain('SameSite=Lax');
    expect(sessionHeader).not.toMatch(/Domain=/i);

    const hostPair = sessionHeader!.split(';')[0]!;
    const sessionValue = hostPair.slice('__Host-angia_session='.length);
    // Chặn cookie-tossing khi gửi bằng tên thường angia_session ở chế độ secure.
    expect(
      (await app.request('/api/me', { headers: { cookie: `angia_session=${sessionValue}` } })).status,
    ).toBe(401);

    // Chặn ký trực tiếp bằng SESSION_COOKIE_SECRET thô chưa qua HKDF domain separation.
    const accountId = await seedAccount(owner, { displayName: 'Chị Tư' });
    const seeded = await seedSession(owner, accountId);
    const rawSigned = (
      await serializeSigned('__Host-angia_session', seeded.id, TEST_COOKIE_SECRET, {
        secure: true,
        path: '/',
      })
    ).split(';')[0]!;
    expect((await app.request('/api/me', { headers: { cookie: rawSigned } })).status).toBe(401);

    const meRes = await app.request('/api/me', { headers: { cookie: hostPair } });
    expect(meRes.status).toBe(200);
    const { csrfToken } = (await meRes.json()) as { csrfToken: string };

    const logoutRes = await app.request('/api/auth/logout', {
      method: 'POST',
      headers: { cookie: hostPair, 'x-csrf-token': csrfToken },
    });
    expect(logoutRes.status).toBe(204);
    expect(logoutRes.headers.get('clear-site-data')).toBe('"cache", "storage"');
    expect(logoutRes.headers.get('cache-control')).toBe('no-store');
    expect(logoutRes.headers.getSetCookie().join('\n')).toMatch(
      /__Host-angia_session=; Max-Age=0; Path=\/.*Secure/,
    );
    expect(logoutRes.headers.getSetCookie().join('\n')).toMatch(
      /(^|\n)angia_session=; Max-Age=0; Path=\/.*Secure/,
    );
  });
});
