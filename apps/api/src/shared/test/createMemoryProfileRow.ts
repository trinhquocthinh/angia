import type { ConsentReceipt } from '@src/features/profiles/domain/ConsentReceipt.js';
import type { HealthProfile, NewProfile } from '@src/features/profiles/domain/HealthProfile.js';

export function createMemoryProfileRow(
  id: string,
  familyId: string,
  input: NewProfile,
  receipt: ConsentReceipt | null,
): HealthProfile {
  return {
    id,
    familyId,
    displayName: input.displayName,
    birthYear: input.birthYear,
    heightCm: input.heightCm ?? null,
    weightKg: input.weightKg ?? null,
    vitalsEnabled: null,
    consentConfirmedAt: null,
    consentConfirmedBy: null,
    consentBasis: null,
    consentStatus: 'pending',
    consentSource: null,
    consentRespondentName: null,
    consentWithdrawnAt: null,
    consentWithdrawnBy: null,
    createdAt: new Date('2026-10-06T00:00:00Z'),
    ...receipt,
  };
}
