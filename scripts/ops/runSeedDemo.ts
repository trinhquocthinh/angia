import type { HealthMasterKeyRing } from '@angia/crypto';
import { drizzle } from 'drizzle-orm/node-postgres';
import type pg from 'pg';
import * as schema from '../../apps/api/src/shared/db/schema/index.js';
import { createSeedFakeObjectStorage } from './createSeedFakeObjectStorage.js';
import type { SeedDemoOptions } from './parseSeedDemoOptions.js';
import { readSeedDemoFamily } from './readSeedDemoFamily.js';
import { checkSeedTarget } from './readSeedFakeCounts.js';
import { seedDemoFamilyTransaction } from './seedDemoFamilyTransaction.js';
import { SeedFakeError } from './SeedFakeError.js';
import { type SeedFakeObjectStorage } from './withSeedFakeImages.js';

interface SeedDemoRunOptions extends Pick<SeedDemoOptions, 'env' | 'owners' | 'weeks'> {
  masterKeys: HealthMasterKeyRing;
  storage?: SeedFakeObjectStorage;
  now?: Date;
}

export async function runSeedDemo(client: pg.Client, options: SeedDemoRunOptions) {
  if (
    !['dev', 'sit'].includes(options.env) ||
    !Number.isInteger(options.weeks) ||
    options.weeks < 1 ||
    options.weeks > 8
  ) {
    throw new SeedFakeError('Môi trường hoặc số tuần seed demo không hợp lệ.');
  }
  const db = drizzle(client, { schema });
  await db.transaction((tx) => checkSeedTarget(tx, options.env));
  const ownedStorage = options.storage ? undefined : createSeedFakeObjectStorage(process.env);
  const storage = options.storage ?? ownedStorage!.storage;
  const report = [];
  const now = options.now ?? new Date();
  try {
    for (const username of [...new Set(options.owners)]) {
      const family = await db.transaction((tx) => readSeedDemoFamily(tx, username));
      const result = await seedDemoFamilyTransaction(client, db, family, { ...options, now }, storage);
      report.push({ ...family, ownerUsername: username, ...result });
    }
    return { env: options.env, weeks: options.weeks, families: report };
  } finally {
    ownedStorage?.close();
  }
}
