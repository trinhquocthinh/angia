import type { components } from '@src/shared/api/schema.gen';
import type { CurrentLegal } from './ports';

export type GoogleRegistrationValues = {
  displayName: string;
  ageConfirmed: boolean;
  legalAgreed: boolean;
};

export function prepareGoogleRegistration(
  values: GoogleRegistrationValues,
  legal: CurrentLegal,
  invitationToken?: string,
  profileLinkToken?: string,
): components['schemas']['CompleteGoogleSignupRequest'] {
  return {
    displayName: values.displayName.trim(),
    ageConfirmed: values.ageConfirmed,
    legalAcceptance: {
      termsVersionId: legal.terms.id,
      privacyVersionId: legal.privacy.id,
    },
    ...(invitationToken ? { invitationToken } : {}),
    ...(profileLinkToken ? { profileLinkToken } : {}),
  };
}
