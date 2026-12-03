import { loadHealthMasterKeys, type HealthMasterKeyRing } from '@angia/crypto';
import type { PgBoss } from 'pg-boss';
import type { Database } from '@src/shared/db/createDatabase.js';
import type { ObjectReader } from '@src/features/documents/application/reviewPorts.js';
import { createDataExportRepository } from '@src/features/dataExport/infrastructure/createDataExportRepository.js';
import { createRateLimitStore } from '@src/shared/rateLimit/infrastructure/createRateLimitStore.js';
import { createRateLimitKeyHasher } from '@src/shared/rateLimit/infrastructure/createRateLimitKeyHasher.js';

export const TEST_HEALTH_MASTER_KEYS = loadHealthMasterKeys({
  masterKeysEnv: `k1:${Buffer.alloc(32, 0x55).toString('base64')}`,
});

export function createProfileTestDataExportDependencies(
  database: Database,
  boss: PgBoss,
  reader: ObjectReader,
  now: () => Date = () => new Date(),
  masterKeys: HealthMasterKeyRing = TEST_HEALTH_MASTER_KEYS,
) {
  const rateLimit = {
    store: createRateLimitStore(database),
    keyHasher: createRateLimitKeyHasher('data-export-test-rate-limit-secret'),
    now: () => now().getTime(),
  };
  return { repository: createDataExportRepository(database, boss, rateLimit), reader, masterKeys, now };
}
