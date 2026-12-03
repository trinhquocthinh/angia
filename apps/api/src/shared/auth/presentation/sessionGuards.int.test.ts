import { createLegalRepository } from '@src/features/legal/infrastructure/createLegalRepository.js';
import { createStubAiBudgetDeps } from '@src/shared/test/createStubAiBudgetDeps.js';
import { createStubReviewDeps } from '@src/shared/test/createStubReviewDeps.js';
import { createStubDocumentDeps } from '@src/shared/test/createStubDocumentDeps.js';
import { createStubProfileLinkDeps } from '@src/shared/test/createStubProfileLinkDeps.js';
import { createStubProfileDeps } from '@src/shared/test/createStubProfileDeps.js';
import { randomUUID } from 'node:crypto';
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '@src/createApp.js';
import { createDatabase } from '@src/shared/db/createDatabase.js';
import { runMigrations } from '@src/shared/db/runMigrations.js';
import { createFakeFamilyAdminRepository } from '@src/shared/test/createFakeFamilyAdminRepository.js';
import { createStubAuthDeps } from '@src/shared/test/createStubAuthDeps.js';
import {
  type SeededSession,
  seedAccount as seedAccountRow,
  seedSession as seedSessionRow,
  TEST_COOKIE_SECRET,
} from '@src/shared/test/seedAuthFixtures.js';
import { startTestDatabase, type TestDatabase } from '@src/shared/test/startTestDatabase.js';
import { createSessionRepository } from '../infrastructure/createSessionRepository.js';
import { requireAdmin } from './requireAdmin.js';
import { requireMain } from './requireMain.js';

const DAY_MS = 24 * 60 * 60 * 1000;

describe('Phiên, CSRF, requireMain/requireAdmin và GET /api/me', () => {
  let db: TestDatabase;
  let owner: pg.Client;
  let pool: pg.Pool;
  let app: ReturnType<typeof createApp>;
  let familyId: string;

  const seedAccount = (fields: { familyRole?: 'main' | 'member'; admin?: boolean } = {}) =>
    seedAccountRow(owner, { ...fields, ...(fields.familyRole ? { familyId } : {}) });

  const seedSession = (accountId: string, expiresInMs?: number) =>
    seedSessionRow(owner, accountId, expiresInMs);

  const sessionExists = async (id: string) =>
    (await owner.query(`SELECT 1 FROM sessions WHERE id = $1`, [id])).rowCount === 1;

  const logout = (session: SeededSession, csrf?: string) =>
    app.request('/api/auth/logout', {
      method: 'POST',
      headers: { cookie: session.cookie, ...(csrf === undefined ? {} : { 'x-csrf-token': csrf }) },
    });

  beforeAll(async () => {
    db = await startTestDatabase();
    await runMigrations(db.ownerUrl);
    owner = new pg.Client({ connectionString: db.ownerUrl });
    await owner.connect();
    familyId = randomUUID();
    await owner.query(`INSERT INTO families (id, name) VALUES ($1, 'Nhà A')`, [familyId]);
    pool = new pg.Pool({ connectionString: db.appUrl });
    const stub = createStubAuthDeps();
    app = createApp({
      profileLinks: createStubProfileLinkDeps(),
      documents: createStubDocumentDeps(),
      ...createStubReviewDeps(),
      legal: createLegalRepository(createDatabase(pool)),
      healthProbes: { db: () => Promise.resolve(), storage: () => Promise.resolve() },
      auth: {
        ...stub,
        login: { ...stub.login, sessions: createSessionRepository(createDatabase(pool)) },
        cookieSecret: TEST_COOKIE_SECRET,
      },
      profiles: createStubProfileDeps(),
      familyAdmin: createFakeFamilyAdminRepository().repository,
      aiBudget: createStubAiBudgetDeps(),
    });
    app.get('/api/test/main-only', requireMain(), (c) => c.text('ok'));
    app.get('/api/test/admin-only', requireAdmin(), (c) => c.text('ok'));
  });

  afterAll(async () => {
    await pool?.end();
    await owner?.end();
    await db?.container.stop();
  });

  it('GET /api/me không có cookie phiên trả 401 ERR_UNAUTHENTICATED', async () => {
    const response = await app.request('/api/me');
    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({
      error: {
        code: 'ERR_UNAUTHENTICATED',
        message: 'Phiên làm việc đã kết thúc hoặc không hợp lệ. Vui lòng đăng nhập lại.',
      },
    });
  });

  it('cookie giả chữ ký hoặc phiên đã hết hạn đều trả 401', async () => {
    const expired = await seedSession(await seedAccount(), -1000);
    const forged = `angia_session=${expired.id}.forged-signature`;
    for (const cookie of [forged, expired.cookie]) {
      const response = await app.request('/api/me', { headers: { cookie } });
      expect(response.status).toBe(401);
    }
  });

  it('tài khoản chờ gán nhóm: /api/me trả tài khoản, family và role null, kèm csrfToken', async () => {
    const session = await seedSession(await seedAccount());
    const response = await app.request('/api/me', { headers: { cookie: session.cookie } });
    expect(response.status).toBe(200);
    expect(response.headers.get('cache-control')).toBe('no-store');
    expect(await response.json()).toEqual({
      account: {
        id: session.accountId,
        displayName: 'Người chờ',
        isSystemAdmin: false,
        healthProfileId: null,
      },
      family: null,
      role: null,
      csrfToken: session.csrf,
      authMethod: 'oidc',
      hasLocalCredential: false,
      onboardingCompletedAt: null,
      emailStatus: { email: null, emailVerified: false, pendingEmail: null },
      features: { redactionSuggestions: false, localEnrollmentEnabled: false },
    });
  });

  it('tài khoản main: /api/me trả nhóm và vai trò', async () => {
    const session = await seedSession(await seedAccount({ familyRole: 'main' }));
    const body = await (await app.request('/api/me', { headers: { cookie: session.cookie } })).json();
    expect(body).toMatchObject({ family: { id: familyId, name: 'Nhà A', isOwner: false }, role: 'main' });
  });

  it('phiên dùng sau ≥ 1 ngày được trượt hạn 30 ngày và đặt lại cookie; phiên mới thì không', async () => {
    const aging = await seedSession(await seedAccount(), 10 * DAY_MS);
    const agingResponse = await app.request('/api/me', { headers: { cookie: aging.cookie } });
    expect(agingResponse.headers.getSetCookie().join('\n')).toMatch(/angia_session=.+; Path=\/; Expires=/);
    const { rows } = await owner.query<{ days: number }>(
      `SELECT extract(epoch FROM expires_at - now()) / 86400 AS days FROM sessions WHERE id = $1`,
      [aging.id],
    );
    expect(Number(rows[0]?.days)).toBeGreaterThan(29.9);

    const fresh = await seedSession(await seedAccount());
    const freshResponse = await app.request('/api/me', { headers: { cookie: fresh.cookie } });
    expect(freshResponse.headers.getSetCookie()).toEqual([]);
  });

  it.each([
    '/api/invitations/inspect',
    '/api/registration-switch',
    '/api/legal/current',
    '/api/health',
    '/api/auth/login',
    '/api/auth/register',
    '/api/auth/password-login',
    '/api/auth/email-verifications/confirm',
    '/api/auth/password-reset-requests',
    '/api/auth/password-resets',
    '/api/auth/callback',
    '/api/consent-invitations/view',
    '/api/consent-invitations/respond',
  ])('route công khai %s không nạp phiên: không trượt hạn, không đặt lại cookie phiên', async (path) => {
    const aging = await seedSession(await seedAccount(), 10 * DAY_MS);
    const expiresAt = async () =>
      (await owner.query<{ e: Date }>(`SELECT expires_at AS e FROM sessions WHERE id = $1`, [aging.id]))
        .rows[0]?.e;
    const before = await expiresAt();
    const response = await app.request(path, { headers: { cookie: aging.cookie } });
    expect(response.headers.getSetCookie().join('\n')).not.toMatch(/angia_session=/);
    expect(await expiresAt()).toEqual(before);
  });

  it('TC-078: POST thiếu hoặc sai X-CSRF-Token bị từ chối ERR_FORBIDDEN, phiên không bị xóa', async () => {
    const session = await seedSession(await seedAccount({ familyRole: 'main' }));
    for (const csrf of [undefined, 'sai-token', `${session.csrf}x`]) {
      const response = await logout(session, csrf);
      expect(response.status).toBe(403);
      expect(await response.json()).toMatchObject({ error: { code: 'ERR_FORBIDDEN' } });
    }
    expect(await sessionExists(session.id)).toBe(true);
  });

  it('POST /api/auth/logout đúng CSRF: xóa phiên, xóa cookie; phiên cũ không dùng lại được', async () => {
    const session = await seedSession(await seedAccount());
    const response = await logout(session, session.csrf);
    expect(response.status).toBe(204);
    expect(response.headers.get('clear-site-data')).toBe('"cache", "storage"');
    expect(response.headers.getSetCookie().join('\n')).toMatch(/angia_session=; Max-Age=0; Path=\//);
    expect(await sessionExists(session.id)).toBe(false);
    expect((await app.request('/api/me', { headers: { cookie: session.cookie } })).status).toBe(401);
  });

  it('request đột biến không có phiên trả 401 trước khi xét CSRF', async () => {
    const response = await app.request('/api/auth/logout', {
      method: 'POST',
      headers: { 'x-csrf-token': 'x' },
    });
    expect(response.status).toBe(401);
  });

  it('requireMain: chỉ main qua; member và tài khoản chờ gán nhóm nhận ERR_FORBIDDEN', async () => {
    const cases = [
      { account: await seedAccount({ familyRole: 'main' }), status: 200 },
      { account: await seedAccount({ familyRole: 'member' }), status: 403 },
      { account: await seedAccount(), status: 403 },
    ];
    for (const { account, status } of cases) {
      const { cookie } = await seedSession(account);
      expect((await app.request('/api/test/main-only', { headers: { cookie } })).status).toBe(status);
    }
  });

  it('requireAdmin: chỉ OIDC và is_system_admin qua; main thường nhận ERR_FORBIDDEN', async () => {
    const admin = await seedSession(await seedAccount({ admin: true }));
    const main = await seedSession(await seedAccount({ familyRole: 'main' }));
    expect((await app.request('/api/test/admin-only', { headers: { cookie: admin.cookie } })).status).toBe(
      200,
    );
    expect((await app.request('/api/test/admin-only', { headers: { cookie: main.cookie } })).status).toBe(
      403,
    );
  });
  it('TC-897: phiên local bị cấm admin dù account có cờ; OIDC mất cờ cũng bị cấm', async () => {
    const accountId = await seedAccount({ admin: true });
    const local = await seedSession(accountId);
    const oidc = await seedSession(accountId);
    await owner.query("UPDATE sessions SET auth_method='local' WHERE id=$1", [local.id]);
    expect((await app.request('/api/test/admin-only', { headers: { cookie: local.cookie } })).status).toBe(
      403,
    );
    expect((await app.request('/api/test/admin-only', { headers: { cookie: oidc.cookie } })).status).toBe(
      200,
    );
    await owner.query('UPDATE accounts SET is_system_admin=false WHERE id=$1', [accountId]);
    expect((await app.request('/api/test/admin-only', { headers: { cookie: oidc.cookie } })).status).toBe(
      403,
    );
  });

  it('TC-904: account bị khoá không resolve được cả phiên local và OIDC', async () => {
    const accountId = await seedAccount();
    const session = await seedSession(accountId);
    await owner.query('UPDATE accounts SET locked_at=now() WHERE id=$1', [accountId]);
    expect((await app.request('/api/me', { headers: { cookie: session.cookie } })).status).toBe(401);
    await owner.query("UPDATE sessions SET auth_method='local' WHERE id=$1", [session.id]);
    expect((await app.request('/api/me', { headers: { cookie: session.cookie } })).status).toBe(401);
  });
});
