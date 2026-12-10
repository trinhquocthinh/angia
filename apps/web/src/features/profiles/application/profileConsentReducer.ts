import type { ConsentDraft } from './readConsentDraft';

export interface ProfileConsentState {
  displayName: string;
  accountId: string;
  draft: ConsentDraft;
  respondentManuallyEdited?: boolean;
}

export type ProfileConsentEvent =
  { type: 'name' | 'account'; value: string } | { type: 'consent'; value: ConsentDraft };

export function profileConsentReducer(
  state: ProfileConsentState,
  event: ProfileConsentEvent,
): ProfileConsentState {
  if (event.type === 'consent') {
    if (event.value.basis !== state.draft.basis) {
      const respondentName = event.value.basis === 'self' ? state.displayName : '';
      return {
        ...state,
        draft: { ...event.value, respondentName },
        respondentManuallyEdited: false,
      };
    }
    if (event.value.respondentName !== state.draft.respondentName) {
      return { ...state, draft: event.value, respondentManuallyEdited: true };
    }
    return { ...state, draft: event.value };
  }
  if (event.type === 'account') {
    return {
      ...state,
      accountId: event.value,
      draft: { checked: false, basis: '', respondentName: '' },
      respondentManuallyEdited: false,
    };
  }
  const suggest =
    state.draft.basis === 'self' &&
    !state.respondentManuallyEdited &&
    (!state.draft.respondentName || state.draft.respondentName === state.displayName);
  return {
    ...state,
    displayName: event.value,
    draft: { ...state.draft, respondentName: suggest ? event.value : state.draft.respondentName },
  };
}
