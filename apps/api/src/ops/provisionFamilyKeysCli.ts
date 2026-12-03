import { provisionFamilyKeys } from './provisionFamilyKeys.js';
import { runOpsCli } from './runOpsCli.js';

await runOpsCli('angia-ops-provision-family-keys', false, ({ client, masterKeys }) =>
  provisionFamilyKeys(client, masterKeys),
);
