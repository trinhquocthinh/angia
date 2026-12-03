import { parseBackupS3Args, createOpsS3Client, loadOpsS3Config } from './loadOpsConfig.js';
import { exportS3BucketArchive, restoreS3BucketArchive } from './backupS3Bucket.js';

async function main(): Promise<void> {
  try {
    const { mode } = parseBackupS3Args(process.argv.slice(2));
    const s3Cfg = loadOpsS3Config(process.env);
    const s3 = createOpsS3Client(s3Cfg);
    try {
      if (mode === 'export') {
        const res = await exportS3BucketArchive(s3, s3Cfg.bucket, process.stdout);
        console.error(JSON.stringify(res));
      } else {
        const res = await restoreS3BucketArchive(s3, s3Cfg.bucket, process.stdin, { cleanExtra: true });
        console.log(JSON.stringify(res, null, 2));
      }
    } finally {
      s3.destroy();
    }
  } catch (error) {
    console.error(
      'backup-s3-bucket thất bại:',
      error instanceof Error ? error.message : 'Lỗi không xác định',
    );
    process.exitCode = 1;
  }
}

await main();
