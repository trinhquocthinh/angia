import type { TourRole } from '../domain/tourRole';
import { tourStepsForRole, type TourStep } from '../domain/tourSteps';

const MEMBER_EMPTY_TODAY_BODY =
  'Khi hồ sơ của bạn được liên kết và có lịch thuốc, dải tuần cùng các buổi uống sẽ hiện tại đây để bạn theo dõi và bấm Đã dùng.';

export interface ResolveTourStepsOptions {
  hasTodayShell: boolean;
}

export function resolveTourSteps(role: TourRole, { hasTodayShell }: ResolveTourStepsOptions): TourStep[] {
  const steps = tourStepsForRole(role);
  if (role !== 'member' || hasTodayShell) return steps;
  return steps.map((step) =>
    step.anchor === 'today-workspace' ? { ...step, body: MEMBER_EMPTY_TODAY_BODY } : step,
  );
}
