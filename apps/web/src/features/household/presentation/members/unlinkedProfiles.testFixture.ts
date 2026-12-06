import type { ProfileListItem } from '@src/features/profiles/application/ports';

export const unlinkedProfiles: ProfileListItem[] = [
  {
    heightCm: null,
    weightKg: null,
    latestBloodPressure: null,
    latestBloodGlucose: null,
    id: 'unlinked',
    familyId: 'family',
    displayName: 'Bé An',
    birthYear: 2020,
    vitalsEnabled: null,
    consentStatus: 'pending',
    consentConfirmedAt: null,
    consentConfirmedBy: null,
    consentBasis: null,
    consentSource: null,
    consentRespondentName: null,
    createdAt: '2026-11-04T00:00:00Z',
    consentAction: null,
    hasLinkedAccount: false,
    consentConfirmedByName: null,
  },
];
