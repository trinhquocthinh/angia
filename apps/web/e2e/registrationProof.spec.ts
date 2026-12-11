import type { Page } from '@playwright/test';
import { expect, test } from '@playwright/test';
import { createChallenge, verifySolution } from 'altcha-lib';
import { deriveKey } from 'altcha-lib/algorithms/sha';
import type { Payload } from 'altcha-lib/types';
import { accountFixture } from './accountFixture.js';
import { fillRegistration } from './accountChecks.js';
const secret = 'registration-browser-test-secret';

test('PoW: worker self, tải riêng đăng ký, chặn gửi lặp và làm mới sau 409/mất mạng', async ({ page }) => {
  const state = await accountFixture(page);
  const workerUrls: string[] = [];
  page.on('worker', (worker) => workerUrls.push(worker.url()));
  let challenges = 0;
  await proofRoutes(page, () => ++challenges);
  await page.goto('/login');
  expect(challenges).toBe(0);
  expect(workerUrls).toHaveLength(0);
  const resources = await page.evaluate(() =>
    performance.getEntriesByType('resource').map((entry) => entry.name),
  );
  expect(resources.some((url) => /registrationProof\.worker|\/sha-/.test(url))).toBe(false);
  await page.goto('/register');
  await fillRegistration(page);
  await expect(page.getByRole('button', { name: 'Tạo tài khoản', exact: true })).toBeEnabled({
    timeout: 15_000,
  });
  expect(workerUrls).toHaveLength(1);
  expect(new URL(workerUrls[0]!).origin).toBe(new URL(page.url()).origin);
  expect(workerUrls[0]).toMatch(/\.js$/);
  let release!: () => void;
  state.hold = new Promise<void>((resolve) => {
    release = resolve;
  });
  Object.assign(state, { code: 'ERR_USERNAME_TAKEN', status: 409 });
  await page.getByRole('button', { name: 'Tạo tài khoản', exact: true }).click();
  await expect.poll(() => state.bodies.length).toBe(1);
  await page
    .locator('form')
    .evaluate((form) => form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })));
  await page.waitForTimeout(50);
  expect(state.bodies).toHaveLength(1);
  release();
  state.hold = null;
  await expect.poll(() => challenges).toBe(2);
  await expect(page.getByRole('button', { name: 'Tạo tài khoản', exact: true })).toBeEnabled({
    timeout: 15_000,
  });
  state.code = 'NETWORK';
  await page.getByRole('button', { name: 'Tạo tài khoản', exact: true }).click();
  await expect.poll(() => challenges).toBe(3);
  await expect(page.getByRole('button', { name: 'Tạo tài khoản', exact: true })).toBeEnabled({
    timeout: 15_000,
  });
  expect(state.bodies).toHaveLength(2);
  const proofs = state.bodies.map((body) => body['registrationProof'] as Payload);
  expect(proofs[0]!.challenge.parameters.data!['jti']).not.toBe(proofs[1]!.challenge.parameters.data!['jti']);
  for (const proof of proofs) {
    expect((await verifySolution({ ...proof, deriveKey, hmacSignatureSecret: secret })).verified).toBe(true);
  }
});

test('PoW: chưa có challenge chặn cả submit bằng mã; lỗi cho thử lại', async ({ page }) => {
  const state = await accountFixture(page);
  await page.route('**/api/auth/register-challenge', (route) => route.fulfill({ status: 503, json: {} }));
  await page.goto('/register');
  await fillRegistration(page);
  await expect(page.getByRole('button', { name: 'Tạo tài khoản', exact: true })).toBeDisabled();
  await page
    .locator('form')
    .evaluate((form) => form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })));
  expect(state.bodies).toHaveLength(0);
  await expect(page.getByRole('button', { name: 'Thử lại xác minh' })).toBeVisible();
});

test('TC-736: PoW tự gia hạn ngầm trước khi hết TTL và gửi được với jti mới', async ({ page }) => {
  const state = await accountFixture(page);
  let challenges = 0;
  let firstExpiresAt = 0;
  await proofRoutes(
    page,
    () => ++challenges,
    (jti) => {
      const ttlMs = jti === 1 ? 3_000 : 120_000;
      if (jti === 1) firstExpiresAt = Date.now() + ttlMs;
      return ttlMs;
    },
  );
  await page.goto('/register');
  await fillRegistration(page);
  const submit = page.getByRole('button', { name: 'Tạo tài khoản', exact: true });
  await expect(submit).toBeEnabled({ timeout: 15_000 });
  expect(challenges).toBe(1);
  await expect.poll(() => challenges, { timeout: 10_000 }).toBe(2);
  await expect.poll(() => Date.now(), { timeout: 10_000 }).toBeGreaterThan(firstExpiresAt + 200);
  await expect(submit).toBeEnabled();
  Object.assign(state, { code: 'ERR_USERNAME_TAKEN', status: 409 });
  await submit.click();
  await expect.poll(() => state.bodies.length).toBe(1);
  const submitted = state.bodies[0]!['registrationProof'] as Payload;
  expect(Number.parseInt(String(submitted.challenge.parameters.data!['jti']), 16)).toBe(2);
  expect((await verifySolution({ ...submitted, deriveKey, hmacSignatureSecret: secret })).verified).toBe(
    true,
  );
  await expect.poll(() => challenges, { timeout: 10_000 }).toBe(3);
});

async function proofRoutes(page: Page, next: () => number, ttlFor: (jti: number) => number = () => 120_000) {
  await page.route('**/api/auth/register-challenge', async (route) => {
    const jti = next();
    return route.fulfill({
      headers: { 'Cache-Control': 'no-store' },
      json: await createChallenge({
        algorithm: 'SHA-256',
        cost: 1,
        keyPrefix: '000',
        deriveKey,
        hmacSignatureSecret: secret,
        expiresAt: new Date(Date.now() + ttlFor(jti)),
        data: { purpose: 'register', jti: jti.toString(16).padStart(32, '0') },
      }),
    });
  });
  await page.route(
    (url) => url.pathname === '/register',
    async (route) => {
      const response = await route.fetch();
      await route.fulfill({
        response,
        headers: { ...response.headers(), 'Content-Security-Policy': "worker-src 'self'" },
      });
    },
  );
}
