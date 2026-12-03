import { parseVerifyEncryptionArgs } from './loadOpsConfig.js';
import { runOpsCli } from './runOpsCli.js';
import { verifyEncryption } from './verifyEncryption.js';

const args = parseVerifyEncryptionArgs(process.argv.slice(2));

await runOpsCli(
  'angia-ops-verify-encryption',
  true,
  ({ client, masterKeys, s3, bucket }) =>
    verifyEncryption({
      client,
      masterKeys,
      s3: s3!,
      bucket: bucket!,
      enforceChecks: args.enforceChecks,
      purgeOrphans: args.purgeOrphans,
    }),
  (result) => result.ok,
);
