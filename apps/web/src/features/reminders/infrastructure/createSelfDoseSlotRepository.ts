import { doseSlotListSchema } from '@angia/contracts';
import { readStoppingResponse } from '@src/features/medications/infrastructure/readStoppingResponse';
import { apiClient } from '@src/shared/api/apiClient';
import type { SelfDoseSlotRepository } from '../application/ports';

export function createSelfDoseSlotRepository(client = apiClient): SelfDoseSlotRepository {
  return {
    get: async (signal) =>
      doseSlotListSchema.parse(
        readStoppingResponse(
          await client.GET('/api/me/profile/dose-slots', signal ? { signal } : {}),
          'Không thể tải khung giờ nhắc. Vui lòng thử lại.',
        ),
      ),
    save: async (slots, csrfToken) =>
      doseSlotListSchema.parse(
        readStoppingResponse(
          await client.PUT('/api/me/profile/dose-slots', {
            body: { slots },
            headers: { 'X-CSRF-Token': csrfToken },
          }),
          'Không thể lưu khung giờ nhắc. Vui lòng thử lại.',
        ),
      ),
  };
}
