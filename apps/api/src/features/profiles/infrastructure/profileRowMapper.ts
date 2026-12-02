import { and, eq } from 'drizzle-orm';
import { healthProfiles } from '@src/shared/db/schema/index.js';
import type { FamilyScopedTx } from '@src/shared/db/withFamilyScope.js';
import type { ConsentReceipt } from '../domain/ConsentReceipt.js';
import type { HealthProfile, NewProfile } from '../domain/HealthProfile.js';

type ProfileRow = typeof healthProfiles.$inferSelect;

export function toHealthProfile(row: ProfileRow): HealthProfile {
  return {
    ...row,
    birthYear: row.birthYear === null ? null : Number(row.birthYear),
  };
}

export async function insertStoredProfile(
  tx: FamilyScopedTx,
  familyId: string,
  { displayName, birthYear }: Pick<NewProfile, 'displayName' | 'birthYear'>,
  receipt: ConsentReceipt | null,
): Promise<HealthProfile> {
  const [profile] = await tx
    .insert(healthProfiles)
    .values({ familyId, displayName, birthYear: String(birthYear), ...receipt })
    .returning();
  if (!profile) throw new Error('Không tạo được hồ sơ');
  return toHealthProfile(profile);
}

export async function updateStoredProfile(
  tx: FamilyScopedTx,
  familyId: string,
  id: string,
  patch: { birthYear?: number; vitalsEnabled?: true | null },
): Promise<HealthProfile> {
  const mapped = {
    ...(patch.birthYear !== undefined ? { birthYear: String(patch.birthYear) } : {}),
    ...(patch.vitalsEnabled !== undefined ? { vitalsEnabled: patch.vitalsEnabled } : {}),
  };
  const [profile] = await tx
    .update(healthProfiles)
    .set(mapped)
    .where(and(eq(healthProfiles.id, id), eq(healthProfiles.familyId, familyId)))
    .returning();
  if (!profile) throw new Error('Không cập nhật được hồ sơ');
  return toHealthProfile(profile);
}
