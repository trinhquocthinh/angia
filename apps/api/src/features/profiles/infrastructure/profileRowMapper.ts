import { openNullableNumeric, sealNullableNumeric } from '@src/shared/crypto/clinicalCryptoHelpers.js';
import type { FamilyEnvelopeCrypto } from '@angia/crypto';
import { and, eq } from 'drizzle-orm';
import { healthProfiles } from '@src/shared/db/schema/index.js';
import { newId } from '@src/shared/db/schema/newId.js';
import type { FamilyScopedTx } from '@src/shared/db/withFamilyScope.js';
import { ensureDefaultDoseSlots } from '@src/features/reminders/infrastructure/ensureDefaultDoseSlots.js';
import {
  openNullableProfileText,
  openProfileBirthYear,
  openProfileText,
  sealProfileText,
} from '@src/shared/crypto/healthProfileCrypto.js';
import type { ConsentReceipt } from '../domain/ConsentReceipt.js';
import type { HealthProfile, NewProfile } from '../domain/HealthProfile.js';

type ProfileRow = typeof healthProfiles.$inferSelect;

export function toHealthProfile(row: ProfileRow, crypto: FamilyEnvelopeCrypto): HealthProfile {
  return {
    ...row,
    heightCm: openNullableNumeric(
      crypto,
      row.familyId,
      row.id,
      'health_profiles',
      row.id,
      'height_cm',
      row.heightCm,
    ),
    weightKg: openNullableNumeric(
      crypto,
      row.familyId,
      row.id,
      'health_profiles',
      row.id,
      'weight_kg',
      row.weightKg,
    ),
    displayName: openProfileText(crypto, row.familyId, row.id, 'display_name', row.displayName),
    birthYear: openProfileBirthYear(crypto, row.familyId, row.id, row.birthYear),
    consentRespondentName: openNullableProfileText(
      crypto,
      row.familyId,
      row.id,
      'consent_respondent_name',
      row.consentRespondentName,
    ),
  };
}

export async function insertStoredProfile(
  tx: FamilyScopedTx,
  familyId: string,
  crypto: FamilyEnvelopeCrypto,
  { displayName, birthYear, heightCm, weightKg }: NewProfile,
  receipt: ConsentReceipt | null,
): Promise<HealthProfile> {
  const id = newId();
  const sealedReceipt = receipt
    ? {
        ...receipt,
        consentRespondentName: sealProfileText(
          crypto,
          familyId,
          id,
          'consent_respondent_name',
          receipt.consentRespondentName,
        ),
      }
    : null;
  const [profile] = await tx
    .insert(healthProfiles)
    .values({
      id,
      familyId,
      displayName: sealProfileText(crypto, familyId, id, 'display_name', displayName),
      birthYear: sealProfileText(crypto, familyId, id, 'birth_year', String(birthYear)),
      heightCm: sealNullableNumeric(
        crypto,
        familyId,
        id,
        'health_profiles',
        id,
        'height_cm',
        heightCm ?? null,
      ),
      weightKg: sealNullableNumeric(
        crypto,
        familyId,
        id,
        'health_profiles',
        id,
        'weight_kg',
        weightKg ?? null,
      ),
      ...sealedReceipt,
    })
    .returning();
  if (!profile) throw new Error('Không tạo được hồ sơ');
  await ensureDefaultDoseSlots(tx, familyId, profile.id);
  return toHealthProfile(profile, crypto);
}

export async function updateStoredProfile(
  tx: FamilyScopedTx,
  familyId: string,
  crypto: FamilyEnvelopeCrypto,
  id: string,
  patch: {
    birthYear?: number;
    vitalsEnabled?: true | null;
    heightCm?: number | null;
    weightKg?: number | null;
  },
): Promise<HealthProfile> {
  const mapped = {
    ...(patch.heightCm !== undefined
      ? {
          heightCm: sealNullableNumeric(
            crypto,
            familyId,
            id,
            'health_profiles',
            id,
            'height_cm',
            patch.heightCm,
          ),
        }
      : {}),
    ...(patch.weightKg !== undefined
      ? {
          weightKg: sealNullableNumeric(
            crypto,
            familyId,
            id,
            'health_profiles',
            id,
            'weight_kg',
            patch.weightKg,
          ),
        }
      : {}),
    ...(patch.birthYear !== undefined
      ? { birthYear: sealProfileText(crypto, familyId, id, 'birth_year', String(patch.birthYear)) }
      : {}),
    ...(patch.vitalsEnabled !== undefined ? { vitalsEnabled: patch.vitalsEnabled } : {}),
  };
  const [profile] = await tx
    .update(healthProfiles)
    .set(mapped)
    .where(and(eq(healthProfiles.id, id), eq(healthProfiles.familyId, familyId)))
    .returning();
  if (!profile) throw new Error('Không cập nhật được hồ sơ');
  return toHealthProfile(profile, crypto);
}
