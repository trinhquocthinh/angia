import type { ProfileRequest } from './ports';
import { readBodyMetricsDraft, type BodyMetricsErrors } from './readBodyMetricsDraft';
import { readConsentDraft, type ConsentDraft, type ConsentMode } from './readConsentDraft';
import {
  readInitialMeasurementDraft,
  type InitialMeasurementErrors,
  type InitialMeasurementInput,
} from './readInitialMeasurementDraft';
import { readProfileDraft } from './readProfileDraft';

export type CreateProfileInput = InitialMeasurementInput & {
  displayName: string;
  birthYear: string;
  linkedAccountId: string;
  assignCreatorAsRecipient?: boolean;
  consent: ConsentDraft;
  heightCm: string;
  weightKg: string;
};

export type CreateProfileErrors = {
  displayName?: string;
  birthYear?: string;
  linkedAccountId?: string;
} & BodyMetricsErrors &
  InitialMeasurementErrors;

export function buildCreateProfileRequest(
  input: CreateProfileInput,
  mode: ConsentMode,
  year: number,
  includeMetrics: boolean,
  confirmOutOfRange: boolean,
): { body: ProfileRequest | null; errors: CreateProfileErrors; error: string; returnToStep1?: boolean } {
  const draft = readProfileDraft(input.displayName, input.birthYear, input.linkedAccountId, year);
  const consent = readConsentDraft(input.consent, mode);
  if (!draft.body || consent.body === null) {
    return { body: null, errors: draft.errors, error: consent.error, returnToStep1: true };
  }
  const isAdultUnlinked = !draft.body.linkedAccountId && year - draft.body.birthYear >= 18;
  const assignRecipient = Boolean(
    input.assignCreatorAsRecipient && isAdultUnlinked && mode === 'attestation' && consent.body,
  );
  let body: ProfileRequest = {
    ...draft.body,
    ...(assignRecipient ? { assignCreatorAsRecipient: true } : {}),
    ...(consent.body ? { consent: consent.body } : {}),
  };
  if (!includeMetrics || mode === 'invitation' || !consent.body) {
    return { body, errors: {}, error: '' };
  }
  const metrics = readBodyMetricsDraft(input.heightCm, input.weightKg, 'create');
  const senior = year - draft.body.birthYear >= 60;
  const initialMeasurement = senior
    ? readInitialMeasurementDraft(input, confirmOutOfRange)
    : { body: undefined, errors: {} };
  const errors: CreateProfileErrors = { ...metrics.errors, ...initialMeasurement.errors };
  if (!metrics.body || initialMeasurement.body === null) {
    return { body: null, errors, error: '' };
  }
  body = {
    ...body,
    ...metrics.body,
    ...(initialMeasurement.body ? { initialMeasurement: initialMeasurement.body } : {}),
  };
  return { body, errors: {}, error: '' };
}
