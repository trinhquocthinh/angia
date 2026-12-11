import type { HealthMasterKeyRing } from '@angia/crypto';
import { findProfileInFamily } from '@src/features/profiles/infrastructure/findProfileInFamily.js';
import { and, eq, sql } from 'drizzle-orm';
import type { Database } from '@src/shared/db/createDatabase.js';
import { doseSlots } from '@src/shared/db/schema/index.js';
import { withFamilyScope, type FamilyScopedTx } from '@src/shared/db/withFamilyScope.js';
import { withSelfScope } from '@src/shared/db/withSelfScope.js';
import type { DoseSlotRepository } from '../application/ports.js';
import type { DailySlot } from '../domain/DoseSlotConfig.js';
import { reconcileProfileTodayReminders } from './reconcileProfileTodayReminders.js';

const slotOrder = sql`array_position(ARRAY['morning','noon','afternoon','evening'], ${doseSlots.slot})`;

async function listStoredSlots(tx: FamilyScopedTx, familyId: string, profileId: string) {
  return (
    await tx
      .select({
        slot: doseSlots.slot,
        time: sql<string>`to_char(${doseSlots.timeOfDay}, 'HH24:MI')`,
      })
      .from(doseSlots)
      .where(and(eq(doseSlots.healthProfileId, profileId), eq(doseSlots.familyId, familyId)))
      .orderBy(slotOrder)
  ).map((row) => ({ slot: row.slot as DailySlot, time: row.time }));
}

// RLS qua withFamilyScope (ghi và đọc main) hoặc withSelfScope (đọc tự xem). Khóa dòng hồ sơ
// (FOR UPDATE) tuần tự hóa hai lệnh lưu đồng thời để lệnh xóa-rồi-ghi không đụng khóa chính.
export function createDoseSlotRepository(
  db: Database,
  masterKeys: HealthMasterKeyRing,
  now: () => Date = () => new Date(),
): DoseSlotRepository {
  return {
    withFamily: (familyId, work) =>
      withFamilyScope(db, familyId, (tx) =>
        work({
          findProfile: (id) => findProfileInFamily(tx, familyId, id, 'update'),
          replaceSlots: async (profileId, slots) => {
            await tx
              .delete(doseSlots)
              .where(and(eq(doseSlots.healthProfileId, profileId), eq(doseSlots.familyId, familyId)));
            if (slots.length > 0) {
              await tx.insert(doseSlots).values(
                slots.map((s) => ({
                  healthProfileId: profileId,
                  familyId,
                  slot: s.slot,
                  timeOfDay: s.time,
                })),
              );
            }
            await reconcileProfileTodayReminders(tx, familyId, profileId, masterKeys, now());
          },
          listSlots: (profileId) => listStoredSlots(tx, familyId, profileId),
        }),
      ),
    withSelf: (scope, work) =>
      withSelfScope(db, scope, (tx) =>
        work({
          findProfile: (id) => findProfileInFamily(tx, scope.familyId, id),
          listSlots: (profileId) => listStoredSlots(tx, scope.familyId, profileId),
        }),
      ),
  };
}
