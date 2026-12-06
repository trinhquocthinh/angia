import type { HealthProfile } from '@src/features/profiles/application/ports';

export const uploadTestProfile = (
  id: string,
  consentStatus: HealthProfile['consentStatus'],
): HealthProfile => ({
  heightCm: null,
  weightKg: null,
  id,
  familyId: 'f',
  displayName: id === 'me' ? 'Mẹ' : 'Ba',
  birthYear: null,
  vitalsEnabled: null,
  consentConfirmedAt: null,
  consentConfirmedBy: null,
  consentBasis: null,
  consentStatus,
  consentSource: consentStatus === 'confirmed' ? 'invitation' : null,
  consentRespondentName: null,
  createdAt: '2026-10-06T00:00:00Z',
});
