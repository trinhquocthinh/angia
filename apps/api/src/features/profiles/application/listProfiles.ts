import { medicationToday } from '@src/features/medications/application/medicationToday.js';
import type { Clock, ProfileRepository } from './ports.js';
import { profileLatestMeasurements } from '../domain/profileLatestMeasurements.js';
import { profileConsentAction } from './profileConsentAction.js';

export function listProfiles(
  repository: ProfileRepository,
  familyId: string,
  actorId: string,
  now: Clock = () => new Date(),
) {
  return repository.withFamily(familyId, async (store) => {
    const profiles = await store.listProfiles();
    const year = Number(medicationToday(now).slice(0, 4));
    const eligible = profiles.filter(
      (p) => p.consentStatus === 'confirmed' && p.birthYear !== null && year - p.birthYear >= 60,
    );
    const measurements = await store.listProfileMeasurements(eligible.map((p) => p.id));
    const latest = new Map<string, (typeof measurements)[number]>();
    for (const measurement of measurements) {
      const key = `${measurement.healthProfileId}:${measurement.kind}`;
      if (!latest.has(key)) latest.set(key, measurement);
    }
    const accounts = await store.listConsentAccounts();
    const names = new Map(accounts.map((a) => [a.id, a.displayName]));
    const linked = new Map(
      accounts.filter((a) => a.healthProfileId !== null).map((a) => [a.healthProfileId, a.id]),
    );
    return profiles.map((profile) => ({
      ...profile,
      ...profileLatestMeasurements(
        latest.get(`${profile.id}:blood_pressure`),
        latest.get(`${profile.id}:glucose`),
      ),
      consentAction: profileConsentAction(profile, linked.get(profile.id) ?? null, actorId),
      hasLinkedAccount: linked.has(profile.id),
      consentConfirmedByName: profile.consentConfirmedBy
        ? (names.get(profile.consentConfirmedBy) ?? null)
        : null,
    }));
  });
}
