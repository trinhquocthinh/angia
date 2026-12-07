import { createTodayWeek } from './todayWeek.js';
import type { components } from '../src/shared/api/schema.gen.js';
type ProfileListItem = components['schemas']['ProfileListItem'];
const profileId = '00000000-0000-4000-8000-000000000002';
const otherId = '00000000-0000-4000-8000-000000000003';
const familyId = '00000000-0000-4000-8000-000000000004';
const accountId = '00000000-0000-4000-8000-000000000005';

const own: ProfileListItem = {
  heightCm: null,
  weightKg: null,
  latestBloodPressure: null,
  latestBloodGlucose: null,
  id: profileId,
  familyId,
  displayName: 'Mẹ',
  birthYear: 1950,
  vitalsEnabled: null,
  consentStatus: 'confirmed',
  consentConfirmedAt: '2026-11-01T00:00:00Z',
  consentConfirmedBy: accountId,
  consentBasis: 'self',
  consentSource: 'self',
  consentRespondentName: null,
  createdAt: '2026-11-01T00:00:00Z',
  consentAction: null,
  hasLinkedAccount: true,
  consentConfirmedByName: 'Mẹ',
};

export function todayState(role: 'main' | 'member') {
  const state = {
    session: {
      csrfToken: 'csrf',
      features: { redactionSuggestions: false },
      role,
      family: { id: familyId, name: 'Nhà thử', isOwner: false },
      account: {
        id: accountId,
        displayName: 'Mẹ',
        isSystemAdmin: false,
        healthProfileId: profileId as string | null,
      },
    },
    profiles: [{ ...own }, { ...own, id: otherId, displayName: 'Ba', hasLinkedAccount: false }],
    consentStatus: 'confirmed' as ProfileListItem['consentStatus'],
    week: createTodayWeek([own, { ...own, id: otherId, displayName: 'Ba' }]),
    readError: false,
    writeError: false,
    reads: [] as string[],
    writes: [] as { method: string; csrf: string | undefined }[],
  };
  return state;
}
export type TodayState = ReturnType<typeof todayState>;
