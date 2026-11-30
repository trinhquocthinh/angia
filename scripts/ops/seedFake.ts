import { rm } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import { parseSeedFakeOptions } from './parseSeedFakeOptions.js';
import { runSeedFake } from './runSeedFake.js';
import { SeedFakeError } from './SeedFakeError.js';
import { writeSeedCredentialsFile } from './writeSeedCredentialsFile.js';

const REPO_ROOT = fileURLToPath(new URL('../../', import.meta.url));

async function main(): Promise<void> {
  const options = parseSeedFakeOptions(process.argv.slice(2), process.env, REPO_ROOT);
  const client = new pg.Client({
    connectionString: options.databaseOwnerUrl,
    connectionTimeoutMillis: 10_000,
    application_name: 'angia-ops-seed-fake',
  });
  await client.connect();
  let wroteCredentialsFile = false;
  try {
    const { report } = await runSeedFake(client, {
      env: options.env,
      repoRoot: REPO_ROOT,
      ...(options.credentialsFile
        ? {
            beforeCommit: async ({ report: pending, credentials }) => {
              await writeSeedCredentialsFile(
                options.credentialsFile!,
                options.env,
                pending.seededAt,
                credentials,
              );
              wroteCredentialsFile = true;
            },
          }
        : {}),
    });
    console.log(JSON.stringify(report, null, 2));
  } catch (error) {
    if (wroteCredentialsFile && options.credentialsFile) {
      await rm(options.credentialsFile, { force: true }).catch(() => undefined);
    }
    throw error;
  } finally {
    await client.end();
  }
}

try {
  await main();
} catch (error) {
  console.error(
    'Nạp dữ liệu giả thất bại:',
    error instanceof SeedFakeError
      ? error.message
      : 'Kiểm tra kết nối, quyền owner, ràng buộc cơ sở dữ liệu hoặc đường dẫn tệp đầu ra; đã huỷ transaction nếu bắt đầu.',
  );
  process.exitCode = 1;
}
