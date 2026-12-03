import { loadHealthMasterKeys, type HealthMasterKeyRing } from '@angia/crypto';
import { S3Client } from '@aws-sdk/client-s3';
import { z } from 'zod';

export interface OpsDbCryptoConfig {
  readonly databaseOwnerUrl: string;
  readonly masterKeys: HealthMasterKeyRing;
}

export interface OpsS3Config {
  readonly endpoint: string;
  readonly region: string;
  readonly bucket: string;
  readonly accessKeyId: string;
  readonly secretAccessKey: string;
  readonly forcePathStyle: boolean;
}

const FORBIDDEN_SECRET_KEYS = [
  'SESSION_COOKIE_SECRET',
  'USERNAME_HASH_SECRET',
  'INVITATION_ENCRYPTION_KEY',
  'REGISTRATION_POW_SECRET',
] as const;

const opsDbCryptoEnvSchema = z.object({
  DATABASE_OWNER_URL: z.string().url(),
  HEALTH_DATA_MASTER_KEYS_FILE: z.string().default(''),
  HEALTH_DATA_MASTER_KEYS: z.string().default(''),
});

const opsS3EnvSchema = z.object({
  S3_ENDPOINT: z.string().url(),
  S3_REGION: z.string().min(1),
  S3_BUCKET: z.string().min(1),
  S3_ACCESS_KEY_ID: z.string().min(1),
  S3_SECRET_ACCESS_KEY: z.string().min(1),
  S3_FORCE_PATH_STYLE: z.enum(['true', 'false']).transform((value) => value === 'true'),
});

const uuidSchema = z.uuid();

export function loadOpsDbAndCryptoConfig(env: NodeJS.ProcessEnv): OpsDbCryptoConfig {
  const parsed = opsDbCryptoEnvSchema.parse(env);
  const forbiddenSecrets = FORBIDDEN_SECRET_KEYS.flatMap((name) => {
    const value = env[name]?.trim();
    return value ? [{ name, value }] : [];
  });
  const masterKeys = loadHealthMasterKeys({
    masterKeysFile: parsed.HEALTH_DATA_MASTER_KEYS_FILE,
    masterKeysEnv: parsed.HEALTH_DATA_MASTER_KEYS,
    forbiddenSecrets,
  });
  return { databaseOwnerUrl: parsed.DATABASE_OWNER_URL, masterKeys };
}

export function loadOpsS3Config(env: NodeJS.ProcessEnv): OpsS3Config {
  const parsed = opsS3EnvSchema.parse(env);
  return {
    endpoint: parsed.S3_ENDPOINT,
    region: parsed.S3_REGION,
    bucket: parsed.S3_BUCKET,
    accessKeyId: parsed.S3_ACCESS_KEY_ID,
    secretAccessKey: parsed.S3_SECRET_ACCESS_KEY,
    forcePathStyle: parsed.S3_FORCE_PATH_STYLE,
  };
}

export function createOpsS3Client(config: OpsS3Config): S3Client {
  return new S3Client({
    endpoint: config.endpoint,
    region: config.region,
    forcePathStyle: config.forcePathStyle,
    credentials: { accessKeyId: config.accessKeyId, secretAccessKey: config.secretAccessKey },
  });
}

export function parseRotateDekArgs(argv: readonly string[]): { familyId: string } {
  let familyId: string | undefined;
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i]!;
    if (arg.startsWith('--family-id=')) {
      familyId = arg.slice('--family-id='.length);
    } else if (arg === '--family-id') {
      familyId = argv[++i];
    } else {
      throw new Error(`Tham số không hợp lệ: ${arg}`);
    }
  }
  const parsed = uuidSchema.safeParse(familyId);
  if (!parsed.success) {
    throw new Error('Yêu cầu --family-id=<uuid> hợp lệ.');
  }
  return { familyId: parsed.data };
}

export function parseVerifyEncryptionArgs(argv: readonly string[]): {
  enforceChecks: boolean;
  purgeOrphans: boolean;
} {
  let enforceChecks = false;
  let purgeOrphans = false;
  for (const arg of argv) {
    if (arg === '--enforce-checks') enforceChecks = true;
    else if (arg === '--purge-orphans') purgeOrphans = true;
    else throw new Error(`Tham số không hợp lệ: ${arg}`);
  }
  return { enforceChecks, purgeOrphans };
}

export function parseBackupS3Args(argv: readonly string[]): { mode: 'export' | 'restore' } {
  if (argv.length !== 1 || (argv[0] !== '--export' && argv[0] !== '--restore')) {
    throw new Error('Yêu cầu đúng một cờ: --export hoặc --restore.');
  }
  return { mode: argv[0] === '--export' ? 'export' : 'restore' };
}
