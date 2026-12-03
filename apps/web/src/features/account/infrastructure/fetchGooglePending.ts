import { apiClient } from '@src/shared/api/apiClient';
import type { FetchGooglePending } from '../application/useGoogleRegistrationForm';
import { accountApiResult } from './accountApiResult';

export const fetchGooglePending: FetchGooglePending = async () => {
  try {
    return accountApiResult(await apiClient.GET('/api/auth/google/pending'));
  } catch (error) {
    return { ok: false, code: error instanceof SyntaxError ? 'UNKNOWN' : 'NETWORK' };
  }
};
