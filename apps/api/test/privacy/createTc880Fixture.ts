import { randomUUID } from 'node:crypto';
import {
  SEND_TRANSACTIONAL_EMAIL_QUEUE,
  SEND_TRANSACTIONAL_EMAIL_QUEUE_OPTIONS,
  sendTransactionalEmailJobSchema,
} from '@angia/contracts';
import { openQueueMailText } from '@angia/crypto';
import { TEST_HEALTH_MASTER_KEYS } from '@src/shared/test/createProfileTestDataExportDependencies.js';
import { createAdminAccountDependencies } from '@src/createAdminAccountDependencies.js';
import { confirmEmailVerification } from '@src/features/account/application/confirmEmailVerification.js';
import { requestEmailVerification } from '@src/features/account/application/requestEmailVerification.js';
import { requestPasswordReset } from '@src/features/account/application/requestPasswordReset.js';
import { resetMemberPassword } from '@src/features/account/application/resetMemberPassword.js';
import { resetPasswordByEmail } from '@src/features/account/application/resetPasswordByEmail.js';
import { createAccountEmails } from '@src/features/account/infrastructure/createAccountEmails.js';
import { createEmailPasswordResets } from '@src/features/account/infrastructure/createEmailPasswordResets.js';
import { createPasswordResetDependencies } from '@src/features/account/infrastructure/createPasswordResetDependencies.js';
import { createArgon2PasswordHasher } from '@src/shared/identity/infrastructure/createArgon2PasswordHasher.js';
import { createRateLimitKeyHasher } from '@src/shared/rateLimit/infrastructure/createRateLimitKeyHasher.js';
import { createRateLimitStore } from '@src/shared/rateLimit/infrastructure/createRateLimitStore.js';
import { seedAccount, seedSession, type SeededSession } from '@src/shared/test/seedAuthFixtures.js';
import type { SentEmailRecord } from '@src/shared/test/scanPrivacyLeaks.js';
import { startProfileTestApp, type ProfileTestApp } from '@src/shared/test/startProfileTestApp.js';

const APP_BASE_URL = 'https://angia.example';
const DELETION_ORIGIN = 'https://angia.test';
const MAIL_FROM = 'no-reply@angia.example';

interface SeedCredentialEmail {
  address: string;
  verified?: boolean;
  pending?: string | null;
}

async function waitForEmailCount(sentEmails: SentEmailRecord[], expected: number, timeoutMs = 15_000) {
  const deadline = Date.now() + timeoutMs;
  while (sentEmails.length < expected) {
    if (Date.now() > deadline) {
      throw new Error(`Hết giờ chờ ${expected} email giao dịch (hiện có ${sentEmails.length})`);
    }
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
}

async function seedLocalCredentialRow(
  t: ProfileTestApp,
  hasher: ReturnType<typeof createArgon2PasswordHasher>,
  accountId: string,
  username: string,
  password: string,
  email?: SeedCredentialEmail,
) {
  const passwordHash = await hasher.hash(password);
  await t.owner.query(
    `UPDATE accounts
     SET username_normalized=$2, email=$3, email_verified_at=$4, pending_email=$5
     WHERE id=$1`,
    [
      accountId,
      username,
      email?.address ?? null,
      email?.verified ? new Date() : null,
      email?.pending ?? null,
    ],
  );
  await t.owner.query(
    `INSERT INTO account_credentials(account_id, password_hash) VALUES($1, $2)
     ON CONFLICT(account_id) DO UPDATE SET password_hash=excluded.password_hash`,
    [accountId, passwordHash],
  );
}

function createEmailAndPasswordHelpers(t: ProfileTestApp) {
  const hasher = createArgon2PasswordHasher();
  const now = () => new Date();
  const rateLimit = {
    store: createRateLimitStore(t.database),
    keyHasher: createRateLimitKeyHasher('tc880-rate-limit-secret'),
    now: () => Date.now(),
  };
  const emails = createAccountEmails(t.database, t.boss, APP_BASE_URL, TEST_HEALTH_MASTER_KEYS);
  const emailPasswordResets = createEmailPasswordResets(
    t.database,
    t.boss,
    APP_BASE_URL,
    TEST_HEALTH_MASTER_KEYS,
  );
  const passwordResets = createPasswordResetDependencies(t.database);

  const runPasswordResetRequest = async (email: string) => {
    const tasks: Promise<void>[] = [];
    const result = await requestPasswordReset(
      {
        emailPasswordResets,
        hasher,
        rateLimit,
        now,
        runInBackground: (task) => {
          tasks.push(Promise.resolve().then(task));
        },
      },
      { email, ip: randomUUID() },
    );
    await Promise.all(tasks);
    return result;
  };

  return {
    seedLocalCredential: (
      accountId: string,
      username: string,
      password: string,
      email?: SeedCredentialEmail,
    ) => seedLocalCredentialRow(t, hasher, accountId, username, password, email),
    requestVerification: (accountId: string) =>
      requestEmailVerification({ emails, rateLimit, now }, accountId),
    confirmVerification: (token: string) => confirmEmailVerification({ emails, now }, token),
    requestPasswordReset: runPasswordResetRequest,
    resetPasswordByEmail: (token: string, newPassword: string) =>
      resetPasswordByEmail({ emailPasswordResets, hasher, now }, { token, newPassword }),
    resetMemberPassword: (
      actor: { accountId: string; familyId: string; role: 'main' | 'member' },
      targetAccountId: string,
    ) =>
      resetMemberPassword(
        { memberPasswordResets: passwordResets.memberPasswordResets, hasher, now },
        actor,
        targetAccountId,
      ),
  };
}

function createAdminHelpers(t: ProfileTestApp) {
  const admin = createAdminAccountDependencies(t.database);
  return {
    lockAccount: (actorAccountId: string, targetAccountId: string, reason: string) =>
      admin.accountLock.repository.lock(actorAccountId, targetAccountId, reason),
    unlockAccount: (actorAccountId: string, targetAccountId: string) =>
      admin.accountLock.repository.unlock(actorAccountId, targetAccountId),
    setRegistrationOpen: (actorAccountId: string, open: boolean) =>
      admin.registrationSwitch.repository.setOpen(actorAccountId, open),
  };
}

// Fixture tích hợp cho TC-880: dùng PostgreSQL + pg-boss thật với consumer Mailer giả ghi nhận bản tin.
export async function createTc880Fixture() {
  const t = await startProfileTestApp(APP_BASE_URL);
  await t.boss.createQueue(SEND_TRANSACTIONAL_EMAIL_QUEUE, SEND_TRANSACTIONAL_EMAIL_QUEUE_OPTIONS);
  const sentEmails: SentEmailRecord[] = [];
  await t.boss.work(SEND_TRANSACTIONAL_EMAIL_QUEUE, { batchSize: 1 }, async ([job]) => {
    if (!job) return;
    const parsed = sendTransactionalEmailJobSchema.parse(job.data);
    const text = 'sealedText' in parsed ? openQueueMailText(TEST_HEALTH_MASTER_KEYS, parsed) : parsed.text;
    sentEmails.push({
      from: MAIL_FROM,
      to: parsed.to,
      subject: parsed.subject,
      text,
    });
  });

  const waitingSession = async (displayName = 'Tài khoản chờ', admin = false) =>
    seedSession(t.owner, await seedAccount(t.owner, { displayName, admin }));

  const deleteAccountHttp = (user: SeededSession, password: string) =>
    t.app.request('/api/me/account-deletion', {
      method: 'POST',
      headers: {
        cookie: user.cookie,
        'x-csrf-token': user.csrf,
        origin: DELETION_ORIGIN,
        'content-type': 'application/json',
      },
      body: JSON.stringify({ password }),
    });

  return {
    ...t,
    appBaseUrl: APP_BASE_URL,
    sentEmails,
    waitingSession,
    deleteAccountHttp,
    waitForEmails: (expected: number, timeoutMs?: number) =>
      waitForEmailCount(sentEmails, expected, timeoutMs),
    ...createEmailAndPasswordHelpers(t),
    ...createAdminHelpers(t),
  };
}

export type Tc880Fixture = Awaited<ReturnType<typeof createTc880Fixture>>;
