import { validBodyMetrics } from '../domain/validBodyMetrics.js';
import { needsProfileGuardian } from '../guardians/application/needsProfileGuardian.js';
import type { UpdateHealthProfileRequest } from '@angia/contracts';
import type { HealthProfile, ProfileOutcome } from '../domain/HealthProfile.js';
import { isValidBirthYear } from '../domain/isValidBirthYear.js';
import type { Clock, ProfileRepository } from './ports.js';

export async function updateProfile(
  repository: ProfileRepository,
  familyId: string,
  profileId: string,
  input: UpdateHealthProfileRequest,
  now: Clock,
  actorId: string,
): Promise<ProfileOutcome<HealthProfile, 'ERR_NOT_FOUND' | 'ERR_VALIDATION' | 'ERR_CONSENT_REQUIRED'>> {
  if (
    !Object.values(input).some((value) => value !== undefined) ||
    !validBodyMetrics(input) ||
    (input.birthYear !== undefined && !isValidBirthYear(input.birthYear, now()))
  ) {
    return { ok: false, code: 'ERR_VALIDATION' };
  }
  return repository.withFamily(familyId, async (store) => {
    if (!(await store.prepareGuardianCreator(actorId))) return { ok: false, code: 'ERR_VALIDATION' };
    const profile = await store.lockProfile(profileId);
    if (!profile) return { ok: false, code: 'ERR_NOT_FOUND' };
    if (
      profile.consentStatus === 'withdrawn' ||
      ((input.heightCm !== undefined || input.weightKg !== undefined) &&
        profile.consentStatus !== 'confirmed')
    ) {
      return { ok: false, code: 'ERR_CONSENT_REQUIRED' };
    }
    if (!needsProfileGuardian(input.birthYear ?? profile.birthYear, false, now()))
      await store.clearProfileGuardians(profileId, actorId);
    const linked = await store.findLinkedAccount(profileId);
    if (
      input.birthYear !== undefined &&
      needsProfileGuardian(input.birthYear, linked !== null, now()) &&
      !needsProfileGuardian(profile.birthYear, linked !== null, now()) &&
      !(await store.hasProfileGuardian(profileId))
    )
      return { ok: false, code: 'ERR_VALIDATION' };
    const patch = {
      ...(input.heightCm !== undefined ? { heightCm: input.heightCm } : {}),
      ...(input.weightKg !== undefined ? { weightKg: input.weightKg } : {}),
      ...(input.birthYear !== undefined ? { birthYear: input.birthYear } : {}),
      ...(input.vitalsEnabled !== undefined
        ? { vitalsEnabled: input.vitalsEnabled ? (true as const) : null }
        : {}),
    };
    return { ok: true, value: await store.updateProfile(profileId, patch) };
  });
}
