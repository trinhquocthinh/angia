import type { DoseWeek } from '@angia/contracts';
import { toDoseAudience } from '@src/features/doseConfirmations/application/toDoseAudience.js';
import type { DoseActor } from '@src/features/doseConfirmations/domain/doseConfirmationAccess.js';
import { medicationToday } from '@src/features/medications/application/medicationToday.js';
import { doseWeekDates } from '../domain/doseWeekDates.js';
import { assembleDoseWeek, type PreparedDoseProfile } from './assembleDoseWeek.js';
import type { DoseWeekRepository } from './ports.js';

type Outcome =
  | { ok: true; value: DoseWeek }
  | { ok: false; code: 'ERR_VALIDATION' | 'ERR_NOT_FOUND' | 'ERR_CONSENT_REQUIRED' };

export async function getDoseWeek(
  repository: DoseWeekRepository,
  request: { familyId: string; profileId: string | undefined; from: string | undefined; actor: DoseActor },
  now: () => Date,
): Promise<Outcome> {
  if (request.from && new Date(`${request.from}T00:00:00Z`).getUTCDay() !== 1)
    return { ok: false, code: 'ERR_VALIDATION' };
  const today = medicationToday(now);
  const dates = doseWeekDates(today, request.from);
  const from = dates[0]!;
  const to = dates[6]!;
  return repository.withFamily(request.familyId, request.profileId, async (store) => {
    const profiles = await store.profiles();
    if (request.profileId) {
      const self = profiles.find((p) => p.profileId === request.profileId);
      if (!self) return { ok: false, code: 'ERR_NOT_FOUND' };
      if (self.consentStatus !== 'confirmed') return { ok: false, code: 'ERR_CONSENT_REQUIRED' };
    }
    const accounts = await store.accounts();
    const prepared: PreparedDoseProfile[] = [];
    for (const profile of profiles) {
      if (
        profile.consentStatus !== 'confirmed' ||
        (request.profileId && profile.profileId !== request.profileId)
      )
        continue;
      const assigned = await store.assignedAccountIds(profile.profileId);
      prepared.push({
        profile,
        audience: toDoseAudience(profile.profileId, accounts, assigned),
        reminders:
          from <= today ? await store.reminders(profile.profileId, from, to < today ? to : today) : [],
        future: to > today ? await store.futureProfile(profile.profileId, assigned, from, to) : null,
      });
    }
    return { ok: true, value: assembleDoseWeek(dates, today, request.actor, accounts, prepared) };
  });
}
