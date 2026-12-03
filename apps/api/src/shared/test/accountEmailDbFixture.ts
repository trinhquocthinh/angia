import { createHash, randomUUID } from 'node:crypto';
import { SEND_TRANSACTIONAL_EMAIL_QUEUE } from '@angia/contracts';
import { openQueueMailText } from '@angia/crypto';
import { createAccountEmails } from '@src/features/account/infrastructure/createAccountEmails.js';
import { createRateLimitKeyHasher } from '@src/shared/rateLimit/infrastructure/createRateLimitKeyHasher.js';
import { createRateLimitStore } from '@src/shared/rateLimit/infrastructure/createRateLimitStore.js';
import { TEST_HEALTH_MASTER_KEYS } from './createProfileTestDataExportDependencies.js';
import { seedSession } from '@src/shared/test/seedAuthFixtures.js';
import { startProfileTestApp } from '@src/shared/test/startProfileTestApp.js';

interface QueuedEmailJobRow {
  data: { to: string; subject: string; sealedText?: string; text?: string };
  deletion_seconds: number;
  keep_until: Date;
  start_after: Date;
}

function decryptCandidateText(data: QueuedEmailJobRow['data']): string {
  if (typeof data.sealedText === 'string') {
    return openQueueMailText(TEST_HEALTH_MASTER_KEYS, {
      to: data.to,
      subject: data.subject,
      sealedText: data.sealedText,
    });
  }
  return data.text ?? '';
}

export async function startEmailTestContext() {
  const t = await startProfileTestApp();
  await t.boss.createQueue(SEND_TRANSACTIONAL_EMAIL_QUEUE);
  const emails = createAccountEmails(t.database, t.boss, 'https://angia.example/', TEST_HEALTH_MASTER_KEYS);
  const now = new Date('2026-11-21T12:00:00Z');
  const rateLimit = {
    store: createRateLimitStore(t.database),
    keyHasher: createRateLimitKeyHasher('email-test-rate-limit-secret'),
    now: () => now.getTime(),
  };
  async function seed(email: string | null = null, verified = false) {
    const id = randomUUID();
    await t.owner.query(
      `INSERT INTO accounts(id,display_name,email,email_verified_at) VALUES($1,'Thử',$2,$3)`,
      [id, email, verified ? now : null],
    );
    await t.owner.query('INSERT INTO account_credentials(account_id,password_hash) VALUES($1,$2)', [
      id,
      '$argon2id$v=19$m=65536,t=3,p=1$c2FsdA$aGFzaA',
    ]);
    const session = await seedSession(t.owner, id);
    return { accountId: id, sessionId: session.id, expectedCredentialVersion: 1 };
  }
  async function rows(accountId: string) {
    return (await t.owner.query('SELECT * FROM accounts WHERE id=$1', [accountId])).rows[0] as {
      email: string | null;
      pending_email: string | null;
      email_verified_at: Date | null;
    };
  }
  async function send(accountId: string) {
    const result = await emails.requestVerification(accountId, now, rateLimit);
    const tokens = await t.owner.query(
      'SELECT * FROM email_verification_tokens WHERE account_id=$1 AND used_at IS NULL',
      [accountId],
    );
    const jobs = await t.owner.query<QueuedEmailJobRow>(
      "SELECT * FROM pgboss.job WHERE name=$1 AND data->>'to'=$2 ORDER BY created_on DESC",
      [SEND_TRANSACTIONAL_EMAIL_QUEUE, tokens.rows[0]?.email],
    );
    let matched: { job: QueuedEmailJobRow; decryptedText: string; token: string } | undefined;
    for (const candidate of jobs.rows) {
      const decryptedText = decryptCandidateText(candidate.data);
      const token = /#token=([A-Za-z0-9_-]+)/.exec(decryptedText)?.[1];
      if (token && digest(token) === tokens.rows[0]?.token_hash) {
        matched = { job: candidate, decryptedText, token };
        break;
      }
    }
    if (!matched) throw new Error('Không có token trong email');
    return { result, tokens: tokens.rows, jobs: jobs.rows, ...matched };
  }
  const digest = (token: string) => createHash('sha256').update(token).digest('hex');
  return { ...t, emails, rateLimit, now, seed, rows, send, digest };
}
