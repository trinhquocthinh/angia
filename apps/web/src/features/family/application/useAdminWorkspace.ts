import { useQuery } from '@tanstack/react-query';
import type { AdminRepository } from './ports';

export function useAdminWorkspace(repository: AdminRepository, csrfToken: string | null) {
  const families = useQuery({
    queryKey: ['admin', 'families'],
    enabled: Boolean(csrfToken),
    retry: false,
    queryFn: ({ signal }) => repository.listFamilies(signal),
  });
  const accounts = useQuery({
    queryKey: ['admin', 'accounts'],
    enabled: Boolean(csrfToken),
    retry: false,
    queryFn: ({ signal }) => repository.listAccounts(signal),
  });
  return { families, accounts };
}
