import { apiClient } from '@src/shared/api/apiClient';
import type { AdminRepository } from '../application/ports';
import { readAdminResponse } from './readAdminResponse';

export function createAdminRepository(client = apiClient): AdminRepository {
  return {
    listFamilies: async (signal) =>
      readAdminResponse(await client.GET('/api/admin/families', { signal: signal ?? null })),
    listAccounts: async (signal) =>
      readAdminResponse(await client.GET('/api/admin/accounts', { signal: signal ?? null })),
  };
}
