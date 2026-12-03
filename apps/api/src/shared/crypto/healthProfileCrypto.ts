import { EncryptionIntegrityError, type FamilyEnvelopeCrypto } from '@angia/crypto';

const PROFILE_TABLE = 'health_profiles';

function ctx(familyId: string, profileId: string, column: string) {
  const pid = profileId.toLowerCase();
  return { familyId: familyId.toLowerCase(), ownerId: pid, table: PROFILE_TABLE, rowId: pid, column };
}

export function sealProfileText(
  crypto: FamilyEnvelopeCrypto,
  familyId: string,
  profileId: string,
  column: 'display_name' | 'birth_year' | 'consent_respondent_name',
  value: string,
): string {
  return crypto.sealColumn(ctx(familyId, profileId, column), value);
}

export function openProfileText(
  crypto: FamilyEnvelopeCrypto,
  familyId: string,
  profileId: string,
  column: 'display_name' | 'birth_year' | 'consent_respondent_name',
  token: string,
): string {
  return crypto.openColumn(ctx(familyId, profileId, column), token);
}

export function openNullableProfileText(
  crypto: FamilyEnvelopeCrypto,
  familyId: string,
  profileId: string,
  column: 'display_name' | 'birth_year' | 'consent_respondent_name',
  token: string | null,
): string | null {
  return token === null ? null : openProfileText(crypto, familyId, profileId, column, token);
}

export function openProfileBirthYear(
  crypto: FamilyEnvelopeCrypto,
  familyId: string,
  profileId: string,
  token: string | null,
): number | null {
  if (token === null) return null;
  const parsed = Number(openProfileText(crypto, familyId, profileId, 'birth_year', token));
  if (!Number.isInteger(parsed)) {
    throw new EncryptionIntegrityError('Giá trị năm sinh giải mã không phải số nguyên hợp lệ.');
  }
  return parsed;
}

export function isMinorProfile(birthYear: number | null, vnYear: number, linked: boolean): boolean {
  return !linked && birthYear !== null && vnYear - birthYear < 18;
}
