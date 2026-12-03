import { rotateKek } from './rotateKek.js';
import { runOpsCli } from './runOpsCli.js';

await runOpsCli('angia-ops-rotate-kek', false, ({ client, masterKeys }) => rotateKek({ client, masterKeys }));
