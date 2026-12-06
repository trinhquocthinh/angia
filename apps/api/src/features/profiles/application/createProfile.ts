import { prepareProfileHealth } from './prepareProfileHealth.js';
import { needsProfileGuardian } from '../guardians/application/needsProfileGuardian.js';
import { createConsentReceipt } from '../domain/createConsentReceipt.js';
import { isValidBirthYear } from '../domain/isValidBirthYear.js';
import type { HealthProfile, NewProfile, ProfileOutcome } from '../domain/HealthProfile.js';
import type { Clock, ProfileRepository } from './ports.js';

export async function createProfile(
  repository: ProfileRepository,
  familyId: string,
  input: NewProfile,
  now: Clock,
  actorId: string,
): Promise<ProfileOutcome<HealthProfile>> {
  if (
    (input.consent?.kind === 'attestation' && input.linkedAccountId !== undefined) ||
    (input.consent?.kind === 'self' && input.linkedAccountId !== actorId)
  ) {
    return { ok: false, code: 'ERR_VALIDATION' };
  }
  const at = now();
  const health = prepareProfileHealth(input, at);
  if (!health.ok) return health;
  const displayName = input.displayName.trim();
  if (!displayName || displayName.length > 60 || !isValidBirthYear(input.birthYear, at)) {
    return { ok: false, code: 'ERR_VALIDATION' };
  }
  return repository.withFamily(familyId, async (store) => {
    const guarded = needsProfileGuardian(input.birthYear, input.linkedAccountId === actorId, at);
    if (guarded && !(await store.prepareGuardianCreator(actorId)))
      return { ok: false, code: 'ERR_VALIDATION' };
    let account = null;
    if (input.linkedAccountId) {
      account = await store.lockAccount(input.linkedAccountId);
      if (!account) return { ok: false, code: 'ERR_NOT_FOUND' };
      if (account.healthProfileId) return { ok: false, code: 'ERR_PROFILE_ALREADY_LINKED' };
    }
    const receipt = createConsentReceipt(
      input.consent,
      input.linkedAccountId ?? null,
      { id: actorId, displayName: account?.displayName ?? null },
      at,
    );
    if (!receipt.ok) return receipt;
    const profile = await store.insertProfile({ ...input, displayName }, receipt.value);
    if (health.value.length)
      await store.insertInitialMeasurements(
        health.value.map((measurement) => ({ ...measurement, healthProfileId: profile.id })),
      );
    if (guarded) await store.addCreatorGuardian(profile.id, actorId);
    // SPEC-004 (E14): chỉ gắn ngay tài khoản của chính người tạo; tài khoản khác phải tự xác nhận qua link (SPEC-040).
    if (input.linkedAccountId === actorId) await store.linkAccount(actorId, profile.id);
    return { ok: true, value: profile };
  });
}
