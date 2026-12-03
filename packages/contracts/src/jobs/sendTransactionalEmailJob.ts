import { z } from 'zod';

// Tech Spec §10.5 & §11.4 (SPEC-088): link chứa #token= bắt buộc bọc bằng KEK_queue trước khi enqueue.
export const SEND_TRANSACTIONAL_EMAIL_QUEUE = 'send-transactional-email';
export const SEND_TRANSACTIONAL_EMAIL_QUEUE_OPTIONS = {
  retryLimit: 5,
  retryDelay: 60,
  retryBackoff: true,
} as const;

const SEALED_QUEUE_MAIL_TEXT_RE = /^qmail1\.[a-zA-Z0-9_-]{1,32}\.[A-Za-z0-9_-]{38,20000}$/;

export const transactionalEmailMessageSchema = z.object({
  to: z.email(),
  subject: z.string().min(1).max(200),
  text: z.string().min(1).max(10000),
});

const sealedTransactionalEmailJobSchema = z
  .object({
    to: z.email(),
    subject: z.string().min(1).max(200),
    sealedText: z.string().regex(SEALED_QUEUE_MAIL_TEXT_RE),
    text: z.undefined().optional(),
  })
  .transform(({ to, subject, sealedText }) => ({ to, subject, sealedText }));

const plainTransactionalEmailJobSchema = z
  .object({
    to: z.email(),
    subject: z.string().min(1).max(200),
    text: z
      .string()
      .min(1)
      .max(10000)
      .refine((value) => !/#token=/i.test(value), {
        message: 'Không được lưu #token= dạng rõ trong hàng đợi email',
      }),
    sealedText: z.undefined().optional(),
  })
  .transform(({ to, subject, text }) => ({ to, subject, text }));

export const sendTransactionalEmailJobSchema = z.union([
  sealedTransactionalEmailJobSchema,
  plainTransactionalEmailJobSchema,
]);
export type SendTransactionalEmailJob = z.infer<typeof sendTransactionalEmailJobSchema>;
