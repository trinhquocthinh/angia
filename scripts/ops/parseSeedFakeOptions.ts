import { resolve, sep } from 'node:path';
import { parseArgs } from 'node:util';
import { SeedFakeError } from './SeedFakeError.js';

export type SeedFakeEnv = 'dev' | 'sit' | 'test';

export interface SeedFakeOptions {
  env: SeedFakeEnv;
  databaseOwnerUrl: string;
  credentialsFile?: string;
}

const ALLOWED_ENVS = new Set<string>(['dev', 'sit', 'test']);

function decodeSafely(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

export function parseDatabaseOwnerUrl(rawUrl: string | undefined): string {
  if (!rawUrl || !rawUrl.trim()) {
    throw new SeedFakeError('Thiếu biến môi trường DATABASE_OWNER_URL.');
  }
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new SeedFakeError('DATABASE_OWNER_URL không đúng định dạng URL.');
  }
  if (parsed.protocol !== 'postgres:' && parsed.protocol !== 'postgresql:') {
    throw new SeedFakeError('DATABASE_OWNER_URL phải dùng giao thức postgres:// hoặc postgresql://.');
  }
  const suspiciousParts = [rawUrl, parsed.username, parsed.hostname, parsed.pathname].flatMap((part) => [
    part,
    decodeSafely(part),
  ]);
  if (suspiciousParts.some((part) => /prod/i.test(part))) {
    throw new SeedFakeError('Từ chối DATABASE_OWNER_URL có dấu hiệu trỏ tới môi trường prod.');
  }
  return rawUrl;
}

function parseCredentialsPath(rawPath: string | undefined, repoRoot: string): string | undefined {
  if (rawPath === undefined) return undefined;
  if (!rawPath.trim()) {
    throw new SeedFakeError('Đường dẫn --credentials-file không được để trống.');
  }
  const resolvedRepo = resolve(repoRoot);
  const resolvedFile = resolve(rawPath);
  const repoPrefix = resolvedRepo.endsWith(sep) ? resolvedRepo : `${resolvedRepo}${sep}`;
  if (resolvedFile === resolvedRepo || resolvedFile.startsWith(repoPrefix)) {
    throw new SeedFakeError('Không được ghi tệp --credentials-file bên trong thư mục mã nguồn repo.');
  }
  return resolvedFile;
}

export function parseSeedFakeOptions(
  argv: readonly string[],
  envVars: Readonly<Record<string, string | undefined>>,
  repoRoot: string,
): SeedFakeOptions {
  let values: { env?: string; 'credentials-file'?: string };
  try {
    ({ values } = parseArgs({
      args: [...argv],
      options: {
        env: { type: 'string' },
        'credentials-file': { type: 'string' },
      },
    }));
  } catch {
    throw new SeedFakeError('Tham số dòng lệnh không hợp lệ; chỉ hỗ trợ --env và --credentials-file.');
  }
  if (values.env && values.env.toLowerCase() === 'prod') {
    throw new SeedFakeError('Cấm tuyệt đối chạy ops:seed-fake trên môi trường prod.');
  }
  if (!values.env || !ALLOWED_ENVS.has(values.env)) {
    throw new SeedFakeError('Bắt buộc truyền --env thuộc một trong các giá trị: dev, sit, test.');
  }
  const databaseOwnerUrl = parseDatabaseOwnerUrl(envVars.DATABASE_OWNER_URL);
  const credentialsFile = parseCredentialsPath(values['credentials-file'], repoRoot);
  return {
    env: values.env as SeedFakeEnv,
    databaseOwnerUrl,
    ...(credentialsFile === undefined ? {} : { credentialsFile }),
  };
}
