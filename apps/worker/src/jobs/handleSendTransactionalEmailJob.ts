import {
  sendTransactionalEmailJobSchema,
  transactionalEmailMessageSchema,
  type SendTransactionalEmailJob,
} from '@angia/contracts';
import { EncryptionIntegrityError, openQueueMailText, type HealthMasterKeyRing } from '@angia/crypto';
import type { Logger } from 'pino';
import type { Mailer } from '@src/shared/mailer/Mailer.js';

function decodeJobMessage(masterKeys: HealthMasterKeyRing, payload: SendTransactionalEmailJob) {
  const text = 'sealedText' in payload ? openQueueMailText(masterKeys, payload) : payload.text;
  return transactionalEmailMessageSchema.safeParse({ to: payload.to, subject: payload.subject, text });
}

// Payload sai/hỏng tag không retry; thiếu kek_id được ném lại để retry sau khi nạp KEK. Không log PII.
export function handleSendTransactionalEmailJob(
  mailer: Mailer,
  logger: Pick<Logger, 'info' | 'error'>,
  masterKeys: HealthMasterKeyRing,
) {
  return async (job: { id: string; data: unknown }): Promise<void> => {
    const parsed = sendTransactionalEmailJobSchema.safeParse(job.data);
    if (!parsed.success) {
      logger.error({ jobId: job.id }, 'Payload email giao dịch không hợp lệ');
      return;
    }
    let message: ReturnType<typeof decodeJobMessage>;
    try {
      message = decodeJobMessage(masterKeys, parsed.data);
    } catch (error) {
      if (error instanceof EncryptionIntegrityError) {
        logger.error({ jobId: job.id }, 'Giải mã email giao dịch thất bại do sai toàn vẹn');
        return;
      }
      throw error;
    }
    if (!message.success) {
      logger.error({ jobId: job.id }, 'Nội dung email giao dịch sau giải mã không hợp lệ');
      return;
    }
    await mailer.send(message.data);
    logger.info({ jobId: job.id }, 'Đã gửi email giao dịch');
  };
}
