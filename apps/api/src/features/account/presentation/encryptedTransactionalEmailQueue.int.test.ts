import { randomUUID } from 'node:crypto';
import { loadHealthMasterKeys, openQueueMailText } from '@angia/crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { seedSession } from '@src/shared/test/seedAuthFixtures.js';
import { seedLegalAcceptance } from '@src/shared/test/seedLegalAcceptance.js';
import { startRegistrationTestApp } from '@src/shared/test/startRegistrationTestApp.js';

const APP_ORIGIN = 'https://angia.example';

describe('TC-960 (SPEC-088, BR-089): mã hóa token nhạy cảm trong hàng đợi email pg-boss', () => {
  let t: Awaited<ReturnType<typeof startRegistrationTestApp>>;
  const tasks: Promise<void>[] = [];

  beforeAll(async () => {
    t = await startRegistrationTestApp(false, {
      now: () => new Date(),
      runInBackground: (task) => {
        tasks.push(Promise.resolve().then(task));
      },
    });
  });

  afterAll(async () => {
    await Promise.all(tasks.splice(0));
    await t?.close();
  });

  it('TC-960: quên mật khẩu và xác minh email không lưu #token= plaintext trong pgboss.job, giữ deleteAfterSeconds = 60', async () => {
    const accountId = randomUUID();
    const email = `tc960-${accountId}@example.com`;
    const password = 'StrongPassword960!';
    await t.owner.query(
      'INSERT INTO accounts(id,username_normalized,display_name,email,email_verified_at) VALUES($1,$2,$3,$4,$5)',
      [accountId, accountId.slice(0, 20), 'Người thử 960', email, null],
    );
    await t.owner.query('INSERT INTO account_credentials(account_id,password_hash) VALUES($1,$2)', [
      accountId,
      await t.account.hasher.hash(password),
    ]);
    await seedLegalAcceptance(t.owner, accountId);
    const device = await seedSession(t.owner, accountId);

    // 1) Gửi yêu cầu xác minh email và kiểm tra trực tiếp bảng pgboss.job.
    const verifyRes = await t.app.request('/api/me/email-verifications', {
      method: 'POST',
      headers: { cookie: device.cookie, 'x-csrf-token': device.csrf },
    });
    expect(verifyRes.status).toBe(202);

    const verifyRows = (
      await t.owner.query(
        "SELECT data, deletion_seconds FROM pgboss.job WHERE name='send-transactional-email' AND data->>'to'=$1 ORDER BY created_on DESC",
        [email],
      )
    ).rows;
    expect(verifyRows).toHaveLength(1);
    const verifyJob = verifyRows[0]!;
    expect(verifyJob.deletion_seconds).toBe(60);
    const serializedVerify = JSON.stringify(verifyJob);
    expect(serializedVerify).not.toContain('#token=');
    expect(serializedVerify).not.toContain('/verify-email');
    expect(verifyJob.data.text).toBeUndefined();
    expect(verifyJob.data.sealedText).toMatch(/^qmail1\.k1\.[A-Za-z0-9_-]{38,}$/);

    const rotatedRing = loadHealthMasterKeys({
      masterKeysEnv: `k2:${Buffer.alloc(32, 0x77).toString('base64')},k1:${Buffer.alloc(32, 0x55).toString('base64')}`,
    });
    const decryptedVerifyText = openQueueMailText(rotatedRing, verifyJob.data);
    const verifyToken = /\/verify-email#token=([A-Za-z0-9_-]+)/.exec(decryptedVerifyText)?.[1];
    expect(verifyToken).toBeTruthy();

    // Token giải mã xác minh được email, mở đường sang quên mật khẩu.
    const confirmRes = await t.app.request('/api/auth/email-verifications/confirm', {
      method: 'POST',
      headers: { origin: APP_ORIGIN, 'content-type': 'application/json' },
      body: JSON.stringify({ token: verifyToken }),
    });
    expect(confirmRes.status).toBe(204);

    // 2) Yêu cầu quên mật khẩu với email đã xác minh và kiểm tra pgboss.job.
    const resetReq = await t.app.request('/api/auth/password-reset-requests', {
      method: 'POST',
      headers: { origin: APP_ORIGIN, 'content-type': 'application/json', 'x-test-ip': '198.51.100.10' },
      body: JSON.stringify({ email }),
    });
    expect(resetReq.status).toBe(202);
    await Promise.all(tasks.splice(0));

    const resetRows = (
      await t.owner.query(
        "SELECT data, deletion_seconds FROM pgboss.job WHERE name='send-transactional-email' AND data->>'to'=$1 ORDER BY created_on DESC",
        [email],
      )
    ).rows;
    expect(resetRows).toHaveLength(2);
    const resetJob = resetRows[0]!;
    expect(resetJob.deletion_seconds).toBe(60);
    const serializedReset = JSON.stringify(resetJob);
    expect(serializedReset).not.toContain('#token=');
    expect(serializedReset).not.toContain('/reset-password');
    expect(resetJob.data.text).toBeUndefined();
    expect(resetJob.data.sealedText).toMatch(/^qmail1\.k1\.[A-Za-z0-9_-]{38,}$/);

    const decryptedResetText = openQueueMailText(rotatedRing, resetJob.data);
    const resetToken = /\/reset-password#token=([A-Za-z0-9_-]+)/.exec(decryptedResetText)?.[1];
    expect(resetToken).toBeTruthy();

    const resetRes = await t.app.request('/api/auth/password-resets', {
      method: 'POST',
      headers: { origin: APP_ORIGIN, 'content-type': 'application/json' },
      body: JSON.stringify({ token: resetToken, newPassword: 'NewStrongPassword960!' }),
    });
    expect(resetRes.status).toBe(204);
  });
});
