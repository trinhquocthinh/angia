import { and, eq } from 'drizzle-orm';
import { doseSlots } from '@src/shared/db/schema/index.js';
import type { FamilyScopedTx } from '@src/shared/db/withFamilyScope.js';
import { DEFAULT_DOSE_SLOTS } from '../domain/DoseSlotConfig.js';

// SPEC-004 / BR-036: chỉ chèn 4 khung giờ mặc định khi hồ sơ chưa có dòng nào trong dose_slots,
// không ghi đè cấu hình mà người dùng đã chủ động chỉnh sửa hoặc tắt bớt buổi.
export async function ensureDefaultDoseSlots(
  tx: FamilyScopedTx,
  familyId: string,
  profileId: string,
): Promise<void> {
  const existing = await tx
    .select({ slot: doseSlots.slot })
    .from(doseSlots)
    .where(and(eq(doseSlots.familyId, familyId), eq(doseSlots.healthProfileId, profileId)))
    .limit(1);
  if (existing.length > 0) return;
  await tx
    .insert(doseSlots)
    .values(
      DEFAULT_DOSE_SLOTS.map(({ slot, time }) => ({
        healthProfileId: profileId,
        familyId,
        slot,
        timeOfDay: time,
      })),
    )
    .onConflictDoNothing({ target: [doseSlots.healthProfileId, doseSlots.slot] });
}
