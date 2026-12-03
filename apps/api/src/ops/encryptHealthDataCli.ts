import { encryptHealthData } from './encryptHealthData.js';
import { runOpsCli } from './runOpsCli.js';

await runOpsCli('angia-ops-encrypt-health-data', true, ({ client, masterKeys, s3, bucket }) =>
  encryptHealthData({ client, masterKeys, s3: s3!, bucket: bucket! }),
);
