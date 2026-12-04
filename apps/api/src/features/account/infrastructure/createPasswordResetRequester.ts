import { createHash, randomBytes } from 'node:crypto';
import {
  SEND_TRANSACTIONAL_EMAIL_QUEUE,
  sendTransactionalEmailJobSchema,
  transactionalEmailMessageSchema,
  type SendTransactionalEmailJob,
} from '@angia/contracts';
import { sealQueueMailText, type HealthMasterKeyRing } from '@angia/crypto';
import { and, eq, isNotNull, isNull, sql } from 'drizzle-orm';
import type { PgBoss } from 'pg-boss';
import type { Database } from '@src/shared/db/createDatabase.js';
import { accountCredentials, accounts, passwordResetTokens } from '@src/shared/db/schema/index.js';
import { toPgBossDb } from '@src/shared/queue/toPgBossDb.js';
import type { EmailPasswordResets } from '../application/passwordResetPorts.js';

function buildSealedResetJob(
  masterKeys: HealthMasterKeyRing,
  email: string,
  appBaseUrl: string,
  token: string,
): SendTransactionalEmailJob {
  const baseUrl = appBaseUrl.replace(/\/+$/, '');
  const message = transactionalEmailMessageSchema.safeParse({
    to: email,
    subject: 'Đặt lại mật khẩu AN GEN',
    text: `Bạn vừa yêu cầu đặt lại mật khẩu cho tài khoản AN GEN.\n\nMở liên kết sau trong 30 phút để đặt lại mật khẩu:\n${baseUrl}/reset-password#token=${token}\n\nNếu bạn không yêu cầu, hãy bỏ qua email này.`,
  });
  if (!message.success) throw new Error('Payload email đặt lại mật khẩu không hợp lệ');
  const sealed = sendTransactionalEmailJobSchema.safeParse({
    to: message.data.to,
    subject: message.data.subject,
    sealedText: sealQueueMailText(masterKeys, message.data),
  });
  if (!sealed.success) throw new Error('Payload email mã hóa không hợp lệ');
  return sealed.data;
}

export function createPasswordResetRequester(
  db: Database,
  boss: PgBoss,
  appBaseUrl: string,
  masterKeys: HealthMasterKeyRing,
): EmailPasswordResets['request'] {
  return (email, now) =>
    db.transaction(async (tx) => {
      const [account] = await tx
        .select({ id: accounts.id, email: accounts.email })
        .from(accounts)
        .innerJoin(accountCredentials, eq(accountCredentials.accountId, accounts.id))
        .where(
          and(
            sql`lower(${accounts.email}) = ${email}`,
            isNotNull(accounts.emailVerifiedAt),
            isNull(accounts.lockedAt),
          ),
        )
        .for('update', { of: accounts });
      if (!account?.email) return;
      const token = randomBytes(32).toString('base64url');
      const job = buildSealedResetJob(masterKeys, account.email, appBaseUrl, token);
      await tx
        .delete(passwordResetTokens)
        .where(and(eq(passwordResetTokens.accountId, account.id), isNull(passwordResetTokens.usedAt)));
      await tx.insert(passwordResetTokens).values({
        accountId: account.id,
        tokenHash: createHash('sha256').update(token).digest('hex'),
        expiresAt: new Date(now.getTime() + 1_800_000),
      });
      const jobId = await boss.send(SEND_TRANSACTIONAL_EMAIL_QUEUE, job, {
        db: toPgBossDb(tx),
        deleteAfterSeconds: 60,
        retentionSeconds: 1800,
      });
      if (!jobId) throw new Error('Không tạo được việc gửi email đặt lại mật khẩu');
    });
}
