import { loadHealthMasterKeys, type HealthMasterKeyRing } from '@angia/crypto';
import { z } from 'zod';
import { parseBillingSources } from '@src/features/aiBilling/infrastructure/parseBillingSources.js';

// Nguồn duy nhất đọc biến môi trường của worker (10-setup-and-ops-guide §3).
// Web Push (E9-S2-T2) dùng chung bộ biến WEB_PUSH_* với API.

// Biến để trống trong .env (chép từ .env.example) coi như chưa đặt.
const unsetWhenEmpty = <T extends z.ZodType>(schema: T) =>
  z.preprocess((value) => (value === '' ? undefined : value), schema.optional());
// Bỏ khoảng trắng/xuống dòng thừa khi dán token, tên nhóm; chuỗi chỉ toàn khoảng trắng bị từ chối (không coi là chưa đặt).
const trimmedText = z.preprocess(
  (value) => (typeof value === 'string' ? value.trim() : value),
  z.string().min(1, 'không được chỉ có khoảng trắng'),
);

const workerEnvSchema = z
  .object({
    STACK: z.enum(['dev', 'sit', 'prod']),
    DATABASE_URL: z.string().url(),
    REGISTRATION_KUMA_PUSH_URL: unsetWhenEmpty(
      z.string().refine((value) => {
        try {
          const url = new URL(value);
          return (
            ['http:', 'https:'].includes(url.protocol) &&
            !url.username &&
            !url.password &&
            !value.includes('?') &&
            !value.includes('#') &&
            /^\/api\/push\/[a-zA-Z0-9_-]+$/.test(url.pathname)
          );
        } catch {
          return false;
        }
      }, 'REGISTRATION_KUMA_PUSH_URL không hợp lệ'),
    ),
    LOG_LEVEL: z.enum(['debug', 'info', 'warn', 'error']).default('info'),
    S3_ENDPOINT: z.string().url(),
    S3_REGION: z.string().min(1),
    S3_BUCKET: z.string().min(1),
    S3_ACCESS_KEY_ID: z.string().min(1),
    S3_SECRET_ACCESS_KEY: z.string().min(1),
    S3_FORCE_PATH_STYLE: z.enum(['true', 'false']).transform((value) => value === 'true'),
    // Run mode độc lập provider; biến cũ chỉ dùng suy ra mode khi chưa đặt AI_RUN_MODE.
    AI_RUN_MODE: unsetWhenEmpty(z.enum(['fake', 'live'])),
    AI_PROVIDER: unsetWhenEmpty(z.enum(['openrouter', 'fake'])),
    OPENROUTER_BASE_URL: z.string().url().default('https://openrouter.ai/api/v1'),
    OPENROUTER_API_KEY: z.string().optional(),
    AI_BILLING_SOURCES_JSON: z.string().default('[]').transform(parseBillingSources),
    AI_PRIMARY_MODEL: z.string().min(1).default('google/gemini-3.1-flash-lite'),
    // Hai biến model cũ giữ tương thích; worker đọc model từ DB, không dùng chúng để định tuyến.
    AI_FALLBACK_MODEL: z.string().min(1).default('moonshotai/kimi-k2.6'),
    // BR-018: trần khởi tạo khi chưa có tháng nào trong extraction_spend.
    AI_DEFAULT_MONTHLY_CAP_USD: z.coerce.number().nonnegative().default(10),
    // CP5.5: lượt mặc định mỗi gia đình/tháng; trùng giá trị API.
    SCAN_QUOTA_DEFAULT_MONTHLY: z.coerce.number().int().nonnegative().default(10),
    // BR-044/SPEC-032: dọn object S3 mồ côi — ân hạn (giờ), trần xóa mỗi lần quét, chạy thử chỉ đếm.
    ORPHAN_OBJECT_GRACE_HOURS: z.coerce.number().int().min(1).default(24),
    ORPHAN_OBJECT_MAX_DELETES: z.coerce.number().int().min(1).default(500),
    ORPHAN_OBJECT_DRY_RUN: z
      .enum(['true', 'false'])
      .default('false')
      .transform((value) => value === 'true'),
    // BR-045/SPEC-033: đồng bộ phiên với Authentik mỗi 5 phút. Bắt buộc ở sit/prod; dev không token = tắt job.
    AUTHENTIK_URL: unsetWhenEmpty(z.string().url()),
    AUTHENTIK_API_TOKEN: unsetWhenEmpty(trimmedText),
    IDP_ACCESS_GROUP_NAME: unsetWhenEmpty(trimmedText),
    // Trùng giá trị API (đồng bộ is_system_admin lúc đăng nhập). API không có mặc định nên sit/prod bắt buộc;
    // dev thiếu thì dùng `angia-admins`.
    ADMIN_GROUP_NAME: unsetWhenEmpty(trimmedText),
    IDP_SYNC_MAX_REVOKES: z.coerce.number().int().min(1).default(10),
    // Tech Spec §10.5: dev không đặt cả bộ thì tắt job; sit/prod bắt buộc SMTP.
    SMTP_HOST: unsetWhenEmpty(trimmedText),
    SMTP_PORT: unsetWhenEmpty(z.coerce.number().int().min(1).max(65535)),
    SMTP_USER: unsetWhenEmpty(trimmedText),
    SMTP_PASSWORD: unsetWhenEmpty(z.string().min(1)),
    SMTP_SECURE: unsetWhenEmpty(z.enum(['true', 'false']).transform((value) => value === 'true')),
    MAIL_FROM: unsetWhenEmpty(trimmedText),
    // SPEC-027: gửi lời nhắc qua Web Push; trùng tên biến và giá trị với API. Bắt buộc đủ bộ ở sit/prod; dev không đặt = tắt job.
    WEB_PUSH_PUBLIC_KEY: unsetWhenEmpty(trimmedText),
    WEB_PUSH_PRIVATE_KEY: unsetWhenEmpty(trimmedText),
    WEB_PUSH_SUBJECT: unsetWhenEmpty(trimmedText),
    IDP_SYNC_DRY_RUN: z
      .enum(['true', 'false'])
      .default('false')
      .transform((value) => value === 'true'),
    // SPEC-087 (ADR-CRYPTO-001): ưu tiên HEALTH_DATA_MASTER_KEYS_FILE, fallback HEALTH_DATA_MASTER_KEYS.
    HEALTH_DATA_MASTER_KEYS_FILE: unsetWhenEmpty(trimmedText),
    HEALTH_DATA_MASTER_KEYS: unsetWhenEmpty(trimmedText),
  })
  .refine((env) => Boolean(env.AI_RUN_MODE || env.AI_PROVIDER), {
    message: 'Cần đặt AI_RUN_MODE=fake|live (hoặc AI_PROVIDER cũ trong thời gian chuyển đổi)',
    path: ['AI_RUN_MODE'],
  })
  .superRefine((env, ctx) => {
    const runtimeKey = env.OPENROUTER_API_KEY?.trim();
    if (
      env.AI_BILLING_SOURCES_JSON.length &&
      runtimeKey &&
      !env.AI_BILLING_SOURCES_JSON.some(
        (source) => source.provider === 'openrouter' && source.apiKey === runtimeKey,
      )
    )
      ctx.addIssue({
        code: 'custom',
        message: 'Nguồn phí phải bao phủ credential OpenRouter đang cấu hình',
        path: ['AI_BILLING_SOURCES_JSON'],
      });
  })
  .superRefine((env, ctx) => {
    if (env.STACK === 'dev' && !env.AUTHENTIK_API_TOKEN) return;
    const required = ['AUTHENTIK_URL', 'AUTHENTIK_API_TOKEN', 'IDP_ACCESS_GROUP_NAME'] as const;
    for (const key of env.STACK === 'dev' ? required : [...required, 'ADMIN_GROUP_NAME' as const])
      if (!env[key])
        ctx.addIssue({
          code: 'custom',
          message: `Đồng bộ phiên IdP (SPEC-033) bắt buộc có ${key}`,
          path: [key],
        });
  })
  .superRefine((env, ctx) => {
    const keys = ['WEB_PUSH_PUBLIC_KEY', 'WEB_PUSH_PRIVATE_KEY', 'WEB_PUSH_SUBJECT'] as const;
    if (env.STACK === 'dev' && keys.every((key) => !env[key])) return;
    for (const key of keys)
      if (!env[key])
        ctx.addIssue({ code: 'custom', message: `Gửi lời nhắc Web Push bắt buộc có ${key}`, path: [key] });
  })
  .superRefine((env, ctx) => {
    const keys = [
      'SMTP_HOST',
      'SMTP_PORT',
      'MAIL_FROM',
      'SMTP_USER',
      'SMTP_PASSWORD',
      'SMTP_SECURE',
    ] as const;
    if (env.STACK === 'dev' && keys.every((key) => env[key] === undefined)) return;
    const required = ['SMTP_HOST', 'SMTP_PORT', 'MAIL_FROM'] as const;
    for (const key of required)
      if (!env[key]) ctx.addIssue({ code: 'custom', message: `Gửi email bắt buộc có ${key}`, path: [key] });
    if (env.STACK === 'prod' || env.SMTP_USER || env.SMTP_PASSWORD)
      for (const key of ['SMTP_USER', 'SMTP_PASSWORD'] as const)
        if (!env[key])
          ctx.addIssue({ code: 'custom', message: `Xác thực SMTP bắt buộc có ${key}`, path: [key] });
  })
  .transform(
    ({
      SMTP_HOST: host,
      SMTP_PORT: port,
      SMTP_SECURE: secure,
      SMTP_USER: user,
      SMTP_PASSWORD: password,
      MAIL_FROM: from,
      WEB_PUSH_PUBLIC_KEY: publicKey,
      WEB_PUSH_PRIVATE_KEY: privateKey,
      WEB_PUSH_SUBJECT: subject,
      ...env
    }) => ({
      ...env,
      AI_RUN_MODE: env.AI_RUN_MODE ?? (env.AI_PROVIDER === 'fake' ? 'fake' : 'live'),
      ADMIN_GROUP_NAME: env.ADMIN_GROUP_NAME ?? 'angia-admins',
      smtp:
        host && port && from
          ? {
              host,
              port,
              secure: secure ?? false,
              from,
              ...(user ? { user } : {}),
              ...(password ? { password } : {}),
            }
          : null,
      webPush: publicKey && privateKey && subject ? { publicKey, privateKey, subject } : null,
    }),
  );

export type WorkerConfig = z.infer<typeof workerEnvSchema> & {
  readonly healthDataMasterKeys: HealthMasterKeyRing;
};

export function loadWorkerConfig(env: NodeJS.ProcessEnv): WorkerConfig {
  const parsed = workerEnvSchema.parse(env);
  const healthDataMasterKeys = loadHealthMasterKeys({
    masterKeysFile: parsed.HEALTH_DATA_MASTER_KEYS_FILE,
    masterKeysEnv: parsed.HEALTH_DATA_MASTER_KEYS,
    forbiddenSecrets: [
      { name: 'SESSION_COOKIE_SECRET', value: env.SESSION_COOKIE_SECRET },
      { name: 'USERNAME_HASH_SECRET', value: env.USERNAME_HASH_SECRET },
      { name: 'INVITATION_ENCRYPTION_KEY', value: env.INVITATION_ENCRYPTION_KEY },
      { name: 'REGISTRATION_POW_SECRET', value: env.REGISTRATION_POW_SECRET },
    ],
  });
  return { ...parsed, healthDataMasterKeys };
}
