import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { RegistrationQuotaExceeded } from '@src/shared/registration/application/RegistrationQuotaExceeded.js';
import { startRegistrationTestApp } from '@src/shared/test/startRegistrationTestApp.js';
import { createDatabase } from '@src/shared/db/createDatabase.js';
import { createLocalIdentityLifecycle } from '@src/shared/identity/infrastructure/createLocalIdentityLifecycle.js';

let t: Awaited<ReturnType<typeof startRegistrationTestApp>>;
let passwordHash: string;
beforeAll(async () => {
  t = await startRegistrationTestApp(false, { now: () => new Date() }, true);
  passwordHash = await t.account.hasher.hash('StrongPassword123');
});
afterAll(async () => {
  await t?.close();
});

function local(ipHash: string, username = `quota.${randomUUID().slice(0, 16)}`) {
  return t.account.accounts.register({
    registrationIpHash: ipHash,
    usernameNormalized: username,
    passwordHash,
    displayName: 'Tài khoản kiểm quota',
    legalAcceptance: t.legalAcceptance,
  });
}
function google(ipHash: string, subject = randomUUID()) {
  return t.account.googleAccounts!.register({
    registrationIpHash: ipHash,
    googleSubject: subject,
    emailNormalized: `${subject}@example.test`,
    displayName: 'Tài khoản Google kiểm quota',
    legalAcceptance: t.legalAcceptance,
  });
}

it('xóa identity vật lý không bị FK mới cản và không giải phóng quota', async () => {
  const ipHash = randomUUID();
  const created = await local(ipHash);
  if (!created.ok) throw new Error('Fixture chưa tạo được account');
  await createLocalIdentityLifecycle(createDatabase(t.pool)).deleteUser(created.account.id);
  expect((await t.pool.query('SELECT id FROM accounts WHERE id=$1', [created.account.id])).rowCount).toBe(0);
  expect(await eventCount(ipHash)).toBe(1);
  expect(await local(ipHash)).toMatchObject({ ok: true });
  await expect(local(ipHash)).rejects.toBeInstanceOf(RegistrationQuotaExceeded);
});
async function eventCount(ipHash: string) {
  const { rows } = await t.pool.query<{ count: number }>(
    'SELECT count(*)::int AS count FROM registration_events WHERE ip_hash = $1',
    [ipHash],
  );
  return rows[0]!.count;
}
async function totals() {
  const { rows } = await t.pool.query<{ accounts: number; credentials: number; legal: number }>(`
    SELECT (SELECT count(*)::int FROM accounts) AS accounts,
      (SELECT count(*)::int FROM account_credentials) AS credentials,
      (SELECT count(*)::int FROM legal_acceptances) AS legal
  `);
  return rows[0]!;
}
async function seedEvents(ipHash: string, agesSeconds: number[]) {
  for (const age of agesSeconds) {
    const id = randomUUID();
    await t.owner.query(`INSERT INTO accounts(id, display_name) VALUES ($1, 'Sự kiện kiểm quota')`, [id]);
    await t.owner.query(
      `INSERT INTO registration_events(account_id, ip_hash, created_at)
       VALUES ($1, $2, clock_timestamp() - $3::double precision * interval '1 second')`,
      [id, ipHash, age],
    );
  }
}
async function quotaError(attempt: Promise<unknown>) {
  const result = await Promise.allSettled([attempt]);
  expect(result[0]?.status).toBe('rejected');
  const error: unknown = (result[0] as PromiseRejectedResult).reason;
  expect(error).toBeInstanceOf(RegistrationQuotaExceeded);
  return error as RegistrationQuotaExceeded;
}

it('10 đăng ký song song cùng IP chỉ tạo 2 tài khoản, credential và event nguyên tử', async () => {
  const ipHash = randomUUID();
  const before = await totals();
  const results = await Promise.allSettled(Array.from({ length: 10 }, () => local(ipHash)));
  const created = results.filter((result) => result.status === 'fulfilled');
  expect(created).toHaveLength(2);
  for (const result of results) {
    if (result.status === 'fulfilled') expect(result.value.ok).toBe(true);
    else expect(result.reason).toBeInstanceOf(RegistrationQuotaExceeded);
  }
  expect(await eventCount(ipHash)).toBe(2);
  expect(await totals()).toEqual({
    accounts: before.accounts + 2,
    credentials: before.credentials + 2,
    legal: before.legal + 4,
  });
});

it('local và Google dùng chung quota; Google đã có vẫn đăng nhập khi quota đầy, không thêm event', async () => {
  const ipHash = randomUUID();
  const subject = randomUUID();
  expect(await local(ipHash)).toMatchObject({ ok: true });
  const firstGoogle = await google(ipHash, subject);
  expect(firstGoogle).toMatchObject({ ok: true });
  const before = await totals();
  await quotaError(local(ipHash));
  await quotaError(google(ipHash));
  expect(await google(ipHash, subject)).toEqual(firstGoogle);
  expect(await eventCount(ipHash)).toBe(2);
  expect(await totals()).toEqual(before);
});

it('trùng username rollback không ghi event, credential hoặc legal và không tiêu quota created', async () => {
  const username = `same.${randomUUID().slice(0, 16)}`;
  expect(await local(randomUUID(), username)).toMatchObject({ ok: true });
  const ipHash = randomUUID();
  const before = await totals();
  expect(await local(ipHash, username)).toEqual({ ok: false, code: 'ERR_USERNAME_TAKEN' });
  expect(await totals()).toEqual(before);
  expect(await eventCount(ipHash)).toBe(0);
  expect(await local(ipHash)).toMatchObject({ ok: true });
  expect(await local(ipHash)).toMatchObject({ ok: true });
  expect(await eventCount(ipHash)).toBe(2);
});

it('cửa sổ 5 phút trượt qua mốc chia bucket vẫn đầy; event quá 5 phút giải phóng quota', async () => {
  const ipHash = randomUUID();
  await seedEvents(ipHash, [10, 10]);
  await t.owner.query(
    `UPDATE registration_events SET created_at = date_trunc('minute', clock_timestamp()) - interval '1 second'
     WHERE ip_hash = $1`,
    [ipHash],
  );
  const error = await quotaError(local(ipHash));
  expect(error.retryAfterSeconds).toBeGreaterThanOrEqual(239);
  expect(error.retryAfterSeconds).toBeLessThanOrEqual(300);
  await t.owner.query(
    `UPDATE registration_events SET created_at = clock_timestamp() - interval '301 seconds'
     WHERE ip_hash = $1`,
    [ipHash],
  );
  expect(await local(ipHash)).toMatchObject({ ok: true });
  expect(await eventCount(ipHash)).toBe(3);
});

it.each([
  { title: '5 trong giờ', ages: [600, 700, 800, 900, 1000], minimum: 2590, maximum: 2600 },
  {
    title: '10 trong ngày',
    ages: Array.from({ length: 10 }, (_, i) => 4000 + i * 100),
    minimum: 81490,
    maximum: 81500,
  },
  {
    title: 'nhiều quota đầy lấy Retry-After lớn nhất',
    ages: Array(10).fill(10) as number[],
    minimum: 86380,
    maximum: 86390,
  },
])('$title chặn cả provider và Retry-After theo sự kiện gây đầy', async ({ ages, minimum, maximum }) => {
  const ipHash = randomUUID();
  await seedEvents(ipHash, ages);
  const before = await totals();
  for (const attempt of [() => local(ipHash), () => google(ipHash)]) {
    const error = await quotaError(attempt());
    expect(error.retryAfterSeconds).toBeGreaterThanOrEqual(minimum);
    expect(error.retryAfterSeconds).toBeLessThanOrEqual(maximum);
  }
  expect(await eventCount(ipHash)).toBe(ages.length);
  expect(await totals()).toEqual(before);
});
