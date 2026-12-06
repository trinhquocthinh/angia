import { parseArgs } from 'node:util';
import { parseDatabaseOwnerUrl } from './parseSeedFakeOptions.js';
import { SeedFakeError } from './SeedFakeError.js';

export interface SeedDemoOptions {
  env: 'dev' | 'sit';
  databaseOwnerUrl: string;
  owners: string[];
  weeks: number;
}

export function parseSeedDemoOptions(
  argv: readonly string[],
  envVars: Readonly<Record<string, string | undefined>>,
): SeedDemoOptions {
  let values;
  try {
    ({ values } = parseArgs({
      args: [...argv],
      options: {
        env: { type: 'string' },
        owner: { type: 'string', multiple: true },
        weeks: { type: 'string' },
      },
    }));
  } catch {
    throw new SeedFakeError('Tham số không hợp lệ; chỉ hỗ trợ --env, --owner và --weeks.');
  }
  if (values.env !== 'dev' && values.env !== 'sit') {
    throw new SeedFakeError('Chỉ cho phép ops:seed-demo trên --env dev hoặc sit; cấm prod.');
  }
  const owners = values.owner?.map((name) => name.trim().toLowerCase());
  if (!owners?.length || owners.some((name) => !name))
    throw new SeedFakeError('Cần ít nhất một --owner không rỗng.');
  const weeks = values.weeks ?? '4';
  if (!/^[1-8]$/.test(weeks)) throw new SeedFakeError('--weeks phải là số nguyên từ 1 đến 8.');
  return {
    env: values.env,
    databaseOwnerUrl: parseDatabaseOwnerUrl(envVars.DATABASE_OWNER_URL),
    owners: [...new Set(owners)],
    weeks: Number(weeks),
  };
}
