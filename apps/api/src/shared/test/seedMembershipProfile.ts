import { randomUUID } from 'node:crypto';
import { sealProfileText } from '@src/shared/crypto/healthProfileCrypto.js';
import { loadTestFamilyCrypto } from './seedFamilyCryptoHelpers.js';
import type { ProfileTestApp } from './startProfileTestApp.js';

// Dữ liệu tổng hợp, chèn bằng owner để chuẩn bị kiểm quyền role app.
export async function seedMembershipProfile(
  t: ProfileTestApp,
  familyId: string,
  actorId: string,
  birthYear: number | null = null,
): Promise<string> {
  const id = randomUUID();
  const crypto = await loadTestFamilyCrypto(t.owner, familyId, t.masterKeys);
  const displayName = sealProfileText(crypto, familyId, id, 'display_name', 'Hồ sơ thử');
  const sealedBirthYear =
    birthYear === null ? null : sealProfileText(crypto, familyId, id, 'birth_year', String(birthYear));
  const respondent = sealProfileText(crypto, familyId, id, 'consent_respondent_name', 'Người thử');
  await t.owner.query(
    `INSERT INTO health_profiles(id,family_id,display_name,birth_year,consent_status,
      consent_source,consent_confirmed_at,consent_confirmed_by,consent_basis,consent_respondent_name)
     VALUES($1,$2,$3,$4,'confirmed','main_attested',now(),$5,'self',$6)`,
    [id, familyId, displayName, sealedBirthYear, actorId, respondent],
  );
  return id;
}
