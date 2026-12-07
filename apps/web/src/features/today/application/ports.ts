import type { DoseWeek } from '@angia/contracts';
import type { DoseConfirmationRepository } from '@src/features/doseConfirmations/application/ports';

export interface TodayRepository extends DoseConfirmationRepository {
  getFamilyWeek(from?: string, signal?: AbortSignal): Promise<DoseWeek>;
  getSelfWeek(from?: string, signal?: AbortSignal): Promise<DoseWeek>;
}
