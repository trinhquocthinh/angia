import { useQuery } from '@tanstack/react-query';

const PUBLIC_REGISTRATION_SWITCH_KEY = ['account', 'registration-switch'] as const;

export function usePublicRegistrationOpen(
  fetchOpen: (signal?: AbortSignal) => Promise<boolean>,
  enabled: boolean,
): boolean {
  const query = useQuery({
    queryKey: PUBLIC_REGISTRATION_SWITCH_KEY,
    queryFn: ({ signal }) => fetchOpen(signal),
    enabled,
    staleTime: 60_000,
    retry: false,
  });
  return query.data ?? true;
}
