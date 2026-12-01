import type { components } from '@src/shared/api/schema.gen';
import { useQuery } from '@tanstack/react-query';
import type { AccountResult } from './ports';

type FetchGooglePending = () => Promise<AccountResult<components['schemas']['GooglePendingSignupResponse']>>;

export function usePendingGoogleSignup(fetchPending: FetchGooglePending) {
  const query = useQuery({
    queryKey: ['account-google-pending'],
    queryFn: fetchPending,
    retry: false,
    staleTime: 0,
  });
  const pending = query.data?.ok ? query.data.data : null;
  const pendingExpired = !query.isPending && (!query.data || !query.data.ok);
  return {
    pending,
    pendingExpired,
    loadingPending: query.isPending,
  };
}
