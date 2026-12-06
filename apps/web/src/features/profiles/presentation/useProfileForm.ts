import { useRef, useState } from 'react';
import {
  buildCreateProfileRequest,
  type CreateProfileErrors,
  type CreateProfileInput,
} from '../application/buildCreateProfileRequest';
import { currentVietnamYear } from '../application/currentVietnamYear';
import type { ProfileRequest } from '../application/ports';
import { ProfileRequestError } from '../application/ProfileRequestError';
import { readBirthYear } from '../application/readBirthYear';
import type { ConsentDraft, ConsentMode } from '../application/readConsentDraft';
import {
  detectOutOfRangeFields,
  type InitialMeasurementInput,
} from '../application/readInitialMeasurementDraft';
import { readProfileDraft } from '../application/readProfileDraft';
import { useProfileConsentForm } from './useProfileConsentForm';

export type ProfileFormStep = 1 | 2;
export type ProfileMetricsValues = InitialMeasurementInput & { heightCm: string; weightKg: string };
export type ProfileFormErrors = CreateProfileErrors;

export type ProfileFormInitial = Partial<ProfileMetricsValues> & {
  step?: ProfileFormStep;
  displayName?: string;
  birthYear?: string;
  linkedAccountId?: string;
  consent?: ConsentDraft;
  confirmOutOfRange?: boolean;
};

type FeedbackState = {
  errors: ProfileFormErrors;
  error: string;
  outOfRangeFields: string[];
  confirmOutOfRange: boolean;
};

export function mapProfileSubmitError(
  cause: unknown,
  initialMeasurement: ProfileRequest['initialMeasurement'],
) {
  if (!(cause instanceof ProfileRequestError)) {
    return { error: cause instanceof Error ? cause.message : 'Không thể lưu hồ sơ. Vui lòng thử lại.' };
  }
  if (['ERR_PROFILE_ALREADY_LINKED', 'ERR_NOT_FOUND'].includes(cause.code ?? '')) {
    return { errors: { linkedAccountId: cause.message }, returnToStep1: true };
  }
  if (cause.code === 'ERR_OUT_OF_RANGE_UNCONFIRMED') {
    const fields = cause.fields.length > 0 ? cause.fields : detectOutOfRangeFields(initialMeasurement);
    return { outOfRange: fields.length > 0 ? fields : ['systolic'] };
  }
  if (cause.code === 'ERR_BP_INVALID') return { errors: { systolic: cause.message } };
  if (cause.code === 'ERR_GLUCOSE_UNIT_REQUIRED') return { errors: { glucoseUnit: cause.message } };
  return { error: cause.message };
}

const initialMetrics = (initial?: ProfileFormInitial): ProfileMetricsValues => ({
  heightCm: initial?.heightCm ?? '',
  weightKg: initial?.weightKg ?? '',
  systolic: initial?.systolic ?? '',
  diastolic: initial?.diastolic ?? '',
  pulse: initial?.pulse ?? '',
  glucoseValue: initial?.glucoseValue ?? '',
  glucoseUnit: initial?.glucoseUnit ?? '',
});

const EMPTY_FEEDBACK = (confirmOutOfRange = false): FeedbackState => ({
  errors: {},
  error: '',
  outOfRangeFields: [],
  confirmOutOfRange,
});

function useStepAndFeedback(initial?: ProfileFormInitial) {
  const [step, setStep] = useState<ProfileFormStep>(initial?.step ?? 1);
  const [metrics, setMetrics] = useState<ProfileMetricsValues>(() => initialMetrics(initial));
  const [feedback, setFeedback] = useState<FeedbackState>(() => EMPTY_FEEDBACK(initial?.confirmOutOfRange));
  const setMetricField = <K extends keyof ProfileMetricsValues>(field: K, value: ProfileMetricsValues[K]) => {
    setMetrics((prev) => ({ ...prev, [field]: value }));
    if (field !== 'heightCm' && field !== 'weightKg') {
      setFeedback((prev) => ({ ...prev, outOfRangeFields: [], confirmOutOfRange: false }));
    }
  };
  const goBackToInfoStep = () => {
    setStep(1);
    setFeedback(EMPTY_FEEDBACK());
  };
  return { step, setStep, metrics, feedback, setFeedback, setMetricField, goBackToInfoStep };
}

async function submitProfileDraft(params: {
  input: CreateProfileInput;
  mode: ConsentMode;
  year: number;
  includeMetrics: boolean;
  confirmOutOfRange: boolean;
  sending: { current: boolean };
  onSave: (body: ProfileRequest) => Promise<unknown>;
  setFeedback: (updater: FeedbackState | ((prev: FeedbackState) => FeedbackState)) => void;
  setStep: (step: ProfileFormStep) => void;
}) {
  const built = buildCreateProfileRequest(
    params.input,
    params.mode,
    params.year,
    params.includeMetrics,
    params.confirmOutOfRange,
  );
  if (!built.body) {
    params.setFeedback((prev) => ({ ...prev, errors: built.errors, error: built.error }));
    if (built.returnToStep1) params.setStep(1);
    return;
  }
  params.setFeedback((prev) => ({ ...prev, errors: {}, error: '' }));
  params.sending.current = true;
  try {
    await params.onSave(built.body);
  } catch (cause) {
    const mapped = mapProfileSubmitError(cause, built.body.initialMeasurement);
    params.setFeedback({
      errors: mapped.errors ?? {},
      error: mapped.error ?? '',
      outOfRangeFields: mapped.outOfRange ?? [],
      confirmOutOfRange: false,
    });
    if (mapped.returnToStep1) params.setStep(1);
  } finally {
    params.sending.current = false;
  }
}

const toConsentInit = (initial?: ProfileFormInitial) => ({
  ...(initial?.displayName !== undefined ? { displayName: initial.displayName } : {}),
  ...(initial?.linkedAccountId !== undefined ? { accountId: initial.linkedAccountId } : {}),
  ...(initial?.consent !== undefined ? { draft: initial.consent } : {}),
});

type ConsentForm = ReturnType<typeof useProfileConsentForm>;

function advanceToMetricsStep(
  consent: ConsentForm,
  birthYear: string,
  year: number,
  setFeedback: (updater: (prev: FeedbackState) => FeedbackState) => void,
  setStep: (step: ProfileFormStep) => void,
) {
  const draft = readProfileDraft(consent.state.displayName, birthYear, consent.state.accountId, year);
  const consentError = !consent.result.body
    ? consent.result.error || 'Vui lòng xác nhận đồng ý trước khi thêm chỉ số.'
    : '';
  setFeedback((prev) => ({ ...prev, errors: draft.errors, error: draft.body ? consentError : '' }));
  if (draft.body && consent.result.body) setStep(2);
}

const toCreateInput = (
  consent: ConsentForm,
  birthYear: string,
  metrics: ProfileMetricsValues,
): CreateProfileInput => ({
  ...metrics,
  displayName: consent.state.displayName,
  birthYear,
  linkedAccountId: consent.state.accountId,
  consent: consent.state.draft,
});

export function useProfileForm(
  pending: boolean,
  onSave: (body: ProfileRequest) => Promise<unknown>,
  currentAccountId: string,
  initial?: ProfileFormInitial,
) {
  const consent = useProfileConsentForm(currentAccountId, toConsentInit(initial));
  const [birthYear, setBirthYear] = useState(initial?.birthYear ?? '');
  const { step, setStep, metrics, feedback, setFeedback, setMetricField, goBackToInfoStep } =
    useStepAndFeedback(initial);
  const sending = useRef(false);
  const year = currentVietnamYear();
  const parsedBirthYear = readBirthYear(birthYear, year);
  const age = parsedBirthYear !== null ? year - parsedBirthYear : null;
  const showMetricsStep = consent.mode !== 'invitation';

  const goToMetricsStep = () =>
    showMetricsStep && advanceToMetricsStep(consent, birthYear, year, setFeedback, setStep);

  const save = async (options?: { includeMetrics?: boolean }) => {
    if (pending || sending.current) return;
    await submitProfileDraft({
      input: toCreateInput(consent, birthYear, metrics),
      mode: consent.mode,
      year,
      includeMetrics: options?.includeMetrics ?? step === 2,
      confirmOutOfRange: feedback.confirmOutOfRange,
      sending,
      onSave,
      setFeedback,
      setStep,
    });
  };

  return {
    step,
    displayName: consent.state.displayName,
    birthYear,
    parsedBirthYear,
    age,
    isSenior: age !== null && age >= 60,
    linkedAccountId: consent.state.accountId,
    consentMode: consent.mode,
    consentDraft: consent.state.draft,
    consentResult: consent.result,
    hasConsent: Boolean(consent.result.body),
    showMetricsStep,
    metrics,
    ...feedback,
    setDisplayName: consent.setName,
    setBirthYear,
    setConsentDraft: consent.setDraft,
    setMetricField,
    setLinkedAccountId: (value: string) => {
      consent.setAccount(value);
      if (value && value !== currentAccountId) setStep(1);
    },
    setConfirmOutOfRange: (value: boolean) => setFeedback((prev) => ({ ...prev, confirmOutOfRange: value })),
    goToMetricsStep,
    goBackToInfoStep,
    save,
  };
}
