import { apiClient } from '@src/shared/api/apiClient';
import type { SubmitGoogleRegistration } from '../application/useGoogleRegistrationForm';
import { accountApiResult } from './accountApiResult';

export const submitGoogleRegistration: SubmitGoogleRegistration = async (body) => {
  try {
    return accountApiResult(await apiClient.POST('/api/auth/google/complete', { body }));
  } catch (error) {
    return { ok: false, code: error instanceof SyntaxError ? 'UNKNOWN' : 'NETWORK' };
  }
};
