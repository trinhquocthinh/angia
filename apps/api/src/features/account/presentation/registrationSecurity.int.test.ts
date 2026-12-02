import { randomUUID } from 'node:crypto';
import { solveChallenge } from 'altcha-lib';
import { deriveKey } from 'altcha-lib/algorithms/sha';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { startRegistrationTestApp } from '@src/shared/test/startRegistrationTestApp.js';

describe('HTTP đăng ký có PoW và quota database thật', () => {
  let t: Awaited<ReturnType<typeof startRegistrationTestApp>>;
  beforeAll(async () => {
    t = await startRegistrationTestApp(false, { now: () => new Date() }, true);
  });
  afterAll(async () => {
    await t?.close();
  });
  const input = () => ({
    username: `u.${randomUUID().slice(0, 8)}`,
    password: 'StrongPassword123',
    displayName: 'Người thử',
    ageConfirmed: true,
    legalAcceptance: t.legalAcceptance,
  });
  const request = (body: unknown, ip = randomUUID()) =>
    t.app.request('/api/auth/register', {
      method: 'POST',
      headers: { origin: 'https://angia.example', 'content-type': 'application/json', 'x-test-ip': ip },
      body: JSON.stringify(body),
    });
  const counts = async () =>
    (
      await t.pool.query(
        'SELECT (SELECT count(*)::int FROM accounts) AS accounts, (SELECT count(*)::int FROM registration_events) AS events, (SELECT count(*)::int FROM sessions) AS sessions',
      )
    ).rows[0];
  async function proof() {
    const challenge = await t.account.registrationSecurity!.proof.issue();
    const solution = await solveChallenge({ challenge, deriveKey });
    if (!solution) throw new Error('Không giải được challenge thử');
    return { challenge, solution };
  }

  it('thiếu PoW chặn trước Argon2 và không ghi account/session', async () => {
    const before = await counts();
    const hash = vi.spyOn(t.account.hasher, 'hash');
    expect((await request(input())).status).toBe(403);
    expect(hash).not.toHaveBeenCalled();
    expect(await counts()).toEqual(before);
    hash.mockRestore();
  });

  it.each(['signature', 'expiresAt'] as const)('PoW sai %s chặn trước Argon2', async (field) => {
    const registrationProof = await proof();
    if (field === 'signature') registrationProof.challenge.signature = '0'.repeat(64);
    else registrationProof.challenge.parameters.expiresAt = Math.floor(Date.now() / 1000) - 1;
    const before = await counts();
    const hash = vi.spyOn(t.account.hasher, 'hash');
    expect((await request({ ...input(), registrationProof })).status).toBe(403);
    expect(hash).not.toHaveBeenCalled();
    expect(await counts()).toEqual(before);
    hash.mockRestore();
  });

  it('một proof gửi song song chỉ một request được tạo account', async () => {
    const registrationProof = await proof();
    const before = await counts();
    const responses = await Promise.all(
      Array.from({ length: 6 }, () => request({ ...input(), registrationProof })),
    );
    expect(responses.filter((r) => r.status === 201)).toHaveLength(1);
    expect(responses.filter((r) => r.status === 403)).toHaveLength(5);
    const after = await counts();
    expect(after.accounts).toBe(before.accounts + 1);
    expect(after.events).toBe(before.events + 1);
  });

  it('account đã commit vẫn ghi created khi tạo session lỗi', async () => {
    const registrationProof = await proof();
    const before = await counts();
    const create = vi
      .spyOn(t.account.sessions, 'create')
      .mockRejectedValueOnce(new Error('session fixture unavailable'));
    expect((await request({ ...input(), registrationProof })).status).toBe(500);
    create.mockRestore();
    const after = await counts();
    expect(after.accounts).toBe(before.accounts + 1);
    expect(after.events).toBe(before.events + 1);
    expect(after.sessions).toBe(before.sessions);
  });

  it('quota đầy trả 429 trước hash và cache block không ghi DB lặp', async () => {
    const ip = randomUUID();
    const registrationIpHash = t.account.registrationSecurity!.hashIp(ip);
    const passwordHash = await t.account.hasher.hash('StrongPassword123');
    for (let i = 0; i < 2; i++)
      await t.account.accounts.register({
        usernameNormalized: `q.${randomUUID().slice(0, 8)}`,
        passwordHash,
        displayName: 'Thử quota',
        legalAcceptance: t.legalAcceptance,
        registrationIpHash,
      });
    const registrationProof = await proof();
    const hash = vi.spyOn(t.account.hasher, 'hash');
    const first = await request({ ...input(), registrationProof }, ip);
    expect(first.status).toBe(429);
    expect(first.headers.get('retry-after')).toMatch(/^[1-9][0-9]*$/);
    const before = await t.pool.query('SELECT sum(count)::int AS n FROM rate_limit_buckets');
    for (let i = 0; i < 30; i++) expect((await request(input(), ip)).status).toBe(429);
    expect((await t.pool.query('SELECT sum(count)::int AS n FROM rate_limit_buckets')).rows).toEqual(
      before.rows,
    );
    expect(hash).not.toHaveBeenCalled();
    hash.mockRestore();
  });

  it('challenge công khai no-store, request thứ mười một bị chặn', async () => {
    const ip = randomUUID();
    for (let i = 0; i < 10; i++) {
      const response = await t.app.request('/api/auth/register-challenge', { headers: { 'x-test-ip': ip } });
      expect(response.status).toBe(200);
      expect(response.headers.get('cache-control')).toBe('no-store');
    }
    expect(
      (await t.app.request('/api/auth/register-challenge', { headers: { 'x-test-ip': ip } })).status,
    ).toBe(429);
  });
});
