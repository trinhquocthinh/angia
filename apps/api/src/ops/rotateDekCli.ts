import { parseRotateDekArgs } from './loadOpsConfig.js';
import { rotateDek } from './rotateDek.js';
import { runOpsCli } from './runOpsCli.js';

const { familyId } = parseRotateDekArgs(process.argv.slice(2));

await runOpsCli('angia-ops-rotate-dek', true, ({ client, masterKeys, s3, bucket }) =>
  rotateDek({ client, masterKeys, s3: s3!, bucket: bucket!, familyId }),
);
