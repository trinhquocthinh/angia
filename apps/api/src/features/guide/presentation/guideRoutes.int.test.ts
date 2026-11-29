import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { meContextResponseSchema, type MeContextResponse } from '@angia/contracts';
import { startRegistrationTestApp } from '@src/shared/test/startRegistrationTestApp.js';
import { seedAccount, seedSession, type SeededSession } from '@src/shared/test/seedAuthFixtures.js';

const PATH = '/api/me/onboarding-completion';

describe('SPEC-082: trạng thái tour theo tài khoản', () => {
  let t: Awaited<ReturnType<typeof startRegistrationTestApp>>;
  beforeAll(async () => {
    t = await startRegistrationTestApp();
  });
  afterAll(async () => {
    await t?.close();
  });

  async function me(cookie: string): Promise<MeContextResponse> {
    const response = await t.app.request('/api/me', { headers: { cookie } });
    expect(response.status).toBe(200);
    return meContextResponseSchema.parse(await response.json());
  }

  function complete(session?: Pick<SeededSession, 'cookie' | 'csrf'>, csrf = session?.csrf) {
    return t.app.request(PATH, {
      method: 'POST',
      headers: { ...(session ? { cookie: session.cookie } : {}), ...(csrf ? { 'x-csrf-token': csrf } : {}) },
    });
  }

  async function stored(accountId: string) {
    const { rows } = await t.owner.query('SELECT onboarding_completed_at FROM accounts WHERE id=$1', [
      accountId,
    ]);
    return rows[0].onboarding_completed_at;
  }

  async function accountInFamily() {
    const familyId = randomUUID();
    await t.owner.query("INSERT INTO families(id,name) VALUES($1,'Nhà tour')", [familyId]);
    const id = await seedAccount(t.owner, { familyId, familyRole: 'member' });
    return { id, familyId };
  }

  async function login(accountId: string) {
    const username = `tour-${randomUUID().slice(0, 20)}`;
    await t.owner.query('UPDATE accounts SET username_normalized=$2 WHERE id=$1', [accountId, username]);
    await t.owner.query('INSERT INTO account_credentials(account_id,password_hash) VALUES($1,$2)', [
      accountId,
      await t.account.hasher.hash('TourPassword123!'),
    ]);
    const response = await t.app.request('/api/auth/password-login', {
      method: 'POST',
      headers: { origin: 'https://angia.example', 'content-type': 'application/json' },
      body: JSON.stringify({ identifier: username, password: 'TourPassword123!' }),
    });
    expect(response.status).toBe(200);
    const cookie = response.headers.get('set-cookie')!.split(';')[0]!;
    const context = await me(cookie);
    return { cookie, csrf: context.csrfToken };
  }

  it('TC-865: phiên khác thấy mốc đầu, gọi lại giữ nguyên và tài khoản cùng nhà không đổi', async () => {
    const { id, familyId } = await accountInFamily();
    const other = await seedAccount(t.owner, { familyId, familyRole: 'member' });
    const first = await seedSession(t.owner, id);
    expect((await me(first.cookie)).onboardingCompletedAt).toBeNull();
    const response = await complete(first);
    expect(response.status).toBe(204);
    expect(response.headers.get('cache-control')).toBe('no-store');
    const second = await login(id);
    const completedAt = (await me(second.cookie)).onboardingCompletedAt;
    expect(completedAt).not.toBeNull();
    expect(new Date(completedAt!).toISOString()).toBe(completedAt);
    expect((await complete(second)).status).toBe(204);
    expect((await me(second.cookie)).onboardingCompletedAt).toBe(completedAt);
    expect((await stored(id)).toISOString()).toBe(completedAt);
    const otherSession = await seedSession(t.owner, other);
    expect((await me(otherSession.cookie)).onboardingCompletedAt).toBeNull();
  });

  it('TC-865: chưa có nhà bị từ chối và không ghi mốc', async () => {
    const id = await seedAccount(t.owner);
    const response = await complete(await seedSession(t.owner, id));
    expect(response.status).toBe(403);
    expect(await response.json()).toMatchObject({ error: { code: 'ERR_FORBIDDEN' } });
    expect(await stored(id)).toBeNull();
  });

  it('TC-865: chưa đăng nhập nhận 401 và no-store', async () => {
    const response = await complete();
    expect(response.status).toBe(401);
    expect(response.headers.get('cache-control')).toBe('no-store');
    expect(await response.json()).toMatchObject({ error: { code: 'ERR_UNAUTHENTICATED' } });
  });

  it.each(['', 'sai-csrf'])('TC-865: thiếu hoặc sai CSRF bị từ chối (%s)', async (csrf) => {
    const { id } = await accountInFamily();
    const response = await complete(await seedSession(t.owner, id), csrf);
    expect(response.status).toBe(403);
    expect(await response.json()).toMatchObject({ error: { code: 'ERR_FORBIDDEN' } });
    expect(await stored(id)).toBeNull();
  });

  it('TC-865: phiên bắt buộc đổi mật khẩu không thể hoàn tất tour', async () => {
    const { id } = await accountInFamily();
    const session = await seedSession(t.owner, id);
    await t.owner.query("UPDATE accounts SET temp_password_expires_at=now()+interval '1 day' WHERE id=$1", [
      id,
    ]);
    await t.owner.query('UPDATE sessions SET password_change_required=true WHERE id=$1', [session.id]);
    const response = await complete(session);
    expect(response.status).toBe(403);
    expect(await response.json()).toMatchObject({ error: { code: 'ERR_PASSWORD_CHANGE_REQUIRED' } });
    expect(await stored(id)).toBeNull();
  });

  it('TC-865: chưa đồng ý điều khoản mới không thể hoàn tất tour', async () => {
    const familyId = randomUUID();
    await t.owner.query("INSERT INTO families(id,name) VALUES($1,'Nhà tour')", [familyId]);
    const id = await seedAccount(t.owner, { familyId, familyRole: 'member', legalAccepted: false });
    const response = await complete(await seedSession(t.owner, id));
    expect(response.status).toBe(403);
    expect(await response.json()).toMatchObject({ error: { code: 'ERR_LEGAL_ACCEPTANCE_REQUIRED' } });
    expect(await stored(id)).toBeNull();
  });
});
