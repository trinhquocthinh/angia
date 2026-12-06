import type { HealthMasterKeyRing } from '@angia/crypto';
import { and, eq, sql } from 'drizzle-orm';
import type pg from 'pg';
import { loadFamilyEnvelope } from '../../apps/api/src/ops/keyAdminSession.js';
import * as schema from '../../apps/api/src/shared/db/schema/index.js';
import { withFamilyScope } from '../../apps/api/src/shared/db/withFamilyScope.js';
import type { Database } from '../../apps/api/src/shared/db/createDatabase.js';
import { seedDemoFamily } from './seedDemoFamily.js';
import { SeedFakeError } from './SeedFakeError.js';
import { withSeedFakeImages, type SeedFakeObjectStorage } from './withSeedFakeImages.js';

export async function seedDemoFamilyTransaction(
  client: pg.Client,
  db: Database,
  family: { familyId: string; ownerAccountId: string },
  options: { masterKeys: HealthMasterKeyRing; weeks: number; now: Date },
  storage: SeedFakeObjectStorage,
) {
  return withSeedFakeImages(storage, (upload) =>
    withFamilyScope(db, family.familyId, async (tx) => {
      // Khóa hàng gia đình trước kiểm tra dấu seed để hai lần chạy đồng thời không nhân dữ liệu.
      await tx
        .select({ id: schema.families.id })
        .from(schema.families)
        .where(
          and(
            eq(schema.families.id, family.familyId),
            eq(schema.families.ownerAccountId, family.ownerAccountId),
          ),
        )
        .for('update')
        .then((rows) => {
          if (!rows.length) throw new SeedFakeError('Chủ hộ đã thay đổi trong lúc nạp dữ liệu demo.');
        });
      const [existing] = await tx
        .select({ id: schema.extractions.id })
        .from(schema.extractions)
        .where(
          and(eq(schema.extractions.familyId, family.familyId), eq(schema.extractions.model, 'seed-demo')),
        )
        .limit(1);
      if (existing)
        return {
          skipped: true,
          message: 'Gia đình đã có dữ liệu seed-demo; bỏ qua.',
          counts: {},
          images: 0,
        };
      const envelope = await loadFamilyEnvelope(client, options.masterKeys, family.familyId);
      const seeded = await seedDemoFamily({
        tx,
        envelope,
        ownerAccountId: family.ownerAccountId,
        weeks: options.weeks,
        now: options.now,
        upload,
      });
      await tx.execute(sql`SET CONSTRAINTS ALL IMMEDIATE`);
      return { skipped: false, ...seeded };
    }),
  );
}
