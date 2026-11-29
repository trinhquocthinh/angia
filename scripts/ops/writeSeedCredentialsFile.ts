import { randomBytes } from 'node:crypto';
import { chmod, mkdir, rename, rm, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import type { FakeAccountSeed } from './generateFakeCredentials.js';
import type { SeedFakeEnv } from './parseSeedFakeOptions.js';

interface SeedCredentialsFilePayload {
  env: SeedFakeEnv;
  generatedAt: string;
  accounts: Array<{
    username: string;
    email: string;
    password: string;
    roleLabel: string;
    familyName: string | null;
  }>;
}

export async function writeSeedCredentialsFile(
  filePath: string,
  env: SeedFakeEnv,
  generatedAt: string,
  accounts: readonly FakeAccountSeed[],
): Promise<void> {
  const payload: SeedCredentialsFilePayload = {
    env,
    generatedAt,
    accounts: accounts.map((a) => ({
      username: a.username,
      email: a.email,
      password: a.password,
      roleLabel: a.roleLabel,
      familyName: a.familyName,
    })),
  };
  const dir = dirname(filePath);
  await mkdir(dir, { recursive: true });
  const tempPath = join(dir, `.seed-fake-${randomBytes(8).toString('hex')}.tmp`);
  try {
    await writeFile(tempPath, `${JSON.stringify(payload, null, 2)}\n`, {
      encoding: 'utf8',
      flag: 'wx',
      mode: 0o600,
    });
    await chmod(tempPath, 0o600);
    await rename(tempPath, filePath);
  } catch (error) {
    await rm(tempPath, { force: true }).catch(() => undefined);
    throw error;
  }
}
