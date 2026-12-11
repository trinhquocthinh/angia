import { useReducer } from 'react';
import { profileConsentReducer } from '../application/profileConsentReducer';
import { readConsentDraft, type ConsentDraft, type ConsentMode } from '../application/readConsentDraft';

export function useProfileConsentForm(
  currentAccountId: string,
  initial?: { displayName?: string; accountId?: string; draft?: ConsentDraft },
) {
  const [state, dispatch] = useReducer(profileConsentReducer, {
    displayName: initial?.displayName ?? '',
    accountId: initial?.accountId ?? '',
    draft: initial?.draft ?? { checked: false, basis: '', respondentName: '' },
    respondentManuallyEdited: false,
  });
  const mode: ConsentMode = !state.accountId
    ? 'attestation'
    : state.accountId === currentAccountId
      ? 'self'
      : 'invitation';
  return {
    state,
    mode,
    setName: (value: string) => dispatch({ type: 'name', value }),
    setAccount: (value: string) => dispatch({ type: 'account', value }),
    setDraft: (value: ConsentDraft) => dispatch({ type: 'consent', value }),
    result: readConsentDraft(state.draft, mode),
  };
}
