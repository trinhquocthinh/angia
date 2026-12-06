import pg from 'pg';
import { loadOpsDbAndCryptoConfig } from '../../apps/api/src/ops/loadOpsConfig.js';
import { parseSeedDemoOptions } from './parseSeedDemoOptions.js';
import { runSeedDemo } from './runSeedDemo.js';
import { SeedFakeError } from './SeedFakeError.js';

async function main(): Promise<void> {
  const options = parseSeedDemoOptions(process.argv.slice(2), process.env);
  const { masterKeys } = loadOpsDbAndCryptoConfig(process.env);
  const client = new pg.Client({
    connectionString: options.databaseOwnerUrl,
    connectionTimeoutMillis: 10_000,
    application_name: 'angia-ops-seed-demo',
  });
  await client.connect();
  try {
    console.log(JSON.stringify(await runSeedDemo(client, { ...options, masterKeys }), null, 2));
  } finally {
    await client.end();
  }
}
try {
  await main();
} catch (error) {
  console.error(
    'Nạp dữ liệu demo thất bại:',
    error instanceof SeedFakeError
      ? error.message
      : 'Kiểm tra cấu hình khóa, kết nối, quyền owner và ràng buộc dữ liệu; transaction gia đình đang nạp đã được hủy nếu bắt đầu.',
  );
  process.exitCode = 1;
}
