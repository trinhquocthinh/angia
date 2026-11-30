import { apiClient } from '@src/shared/api/apiClient';
import type { GuideTourRepository } from '../application/ports';

export function createGuideTourRepository(client = apiClient): GuideTourRepository {
  return {
    completeOnboarding: async (csrfToken) => {
      await client.POST('/api/me/onboarding-completion', {
        headers: { 'X-CSRF-Token': csrfToken },
      });
    },
  };
}
