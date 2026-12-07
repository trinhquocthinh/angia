import { doseWeekSchema } from '@angia/contracts';
import { createDoseConfirmationRepository } from '@src/features/doseConfirmations/infrastructure/createDoseConfirmationRepository';
import { readStoppingResponse } from '@src/features/medications/infrastructure/readStoppingResponse';
import { apiClient } from '@src/shared/api/apiClient';
import type { TodayRepository } from '../application/ports';

const LOAD_ERROR = 'Không thể tải liều trong tuần. Vui lòng thử lại.';

export function createTodayRepository(client = apiClient): TodayRepository {
  return {
    ...createDoseConfirmationRepository(client),
    getFamilyWeek: async (from, signal) =>
      doseWeekSchema.parse(
        readStoppingResponse(
          await client.GET('/api/family/dose-week', {
            ...(from ? { params: { query: { from } } } : {}),
            cache: 'no-store',
            signal: signal ?? null,
          }),
          LOAD_ERROR,
        ),
      ),
    getSelfWeek: async (from, signal) =>
      doseWeekSchema.parse(
        readStoppingResponse(
          await client.GET('/api/me/profile/dose-week', {
            ...(from ? { params: { query: { from } } } : {}),
            cache: 'no-store',
            signal: signal ?? null,
          }),
          LOAD_ERROR,
        ),
      ),
  };
}
