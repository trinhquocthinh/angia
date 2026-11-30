import nodemailer from 'nodemailer';
import type SMTPTransport from 'nodemailer/lib/smtp-transport/index.js';
import type { WorkerConfig } from '@src/shared/config/loadWorkerConfig.js';
import type { Mailer } from './Mailer.js';

// Mailpit không cần auth; khi có auth và không dùng TLS trực tiếp thì bắt buộc STARTTLS (F-04).
export function createSmtpMailer(
  config: NonNullable<WorkerConfig['smtp']>,
  createTransport: (options: SMTPTransport.Options) => {
    sendMail(message: { from: string; to: string; subject: string; text: string }): Promise<unknown>;
  } = nodemailer.createTransport,
): Mailer {
  const hasAuth = Boolean(config.user && config.password);
  const transport = createTransport({
    host: config.host,
    port: config.port,
    secure: config.secure,
    ...(hasAuth ? { auth: { user: config.user!, pass: config.password! } } : {}),
    ...(hasAuth && !config.secure ? { requireTLS: true } : {}),
  });
  return {
    async send(message) {
      try {
        await transport.sendMail({
          from: config.from,
          to: message.to,
          subject: message.subject,
          text: message.text,
        });
      } catch {
        throw new Error('SMTP_SEND_FAILED');
      }
    },
  };
}
