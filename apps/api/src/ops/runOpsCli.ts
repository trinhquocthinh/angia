import type { HealthMasterKeyRing } from '@angia/crypto';
import type { S3Client } from '@aws-sdk/client-s3';
import pg from 'pg';
import { createOpsS3Client, loadOpsDbAndCryptoConfig, loadOpsS3Config } from './loadOpsConfig.js';

export interface OpsRuntime {
  readonly client: pg.Client;
  readonly masterKeys: HealthMasterKeyRing;
  readonly s3?: S3Client | undefined;
  readonly bucket?: string | undefined;
}

// Khung chạy CLI vận hành chuẩn: kiểm tra cấu hình ngay lúc boot và không in chuỗi kết nối hay khóa bí mật.
export async function runOpsCli<T>(
  appName: string,
  needsS3: boolean,
  action: (runtime: OpsRuntime) => Promise<T>,
  isOk: (result: T) => boolean = () => true,
): Promise<void> {
  try {
    const { databaseOwnerUrl, masterKeys } = loadOpsDbAndCryptoConfig(process.env);
    const s3Cfg = needsS3 ? loadOpsS3Config(process.env) : undefined;
    const s3 = s3Cfg ? createOpsS3Client(s3Cfg) : undefined;
    const client = new pg.Client({
      connectionString: databaseOwnerUrl,
      connectionTimeoutMillis: 15_000,
      application_name: appName,
    });
    await client.connect();
    try {
      const result = await action({ client, masterKeys, s3, bucket: s3Cfg?.bucket });
      console.log(JSON.stringify(result, null, 2));
      if (!isOk(result)) process.exitCode = 1;
    } finally {
      s3?.destroy();
      await client.end().catch(() => {});
    }
  } catch (error) {
    console.error(`${appName} thất bại:`, error instanceof Error ? error.message : 'Lỗi không xác định');
    process.exitCode = 1;
  }
}
