import { describe, expect, it } from 'vitest';
import { tourStepsForRole } from '../domain/tourSteps';
import { resolveTourSteps } from './resolveTourSteps';

const UNLINKED_MEMBER_TODAY_BODY =
  'Khi hồ sơ của bạn được liên kết và có lịch thuốc, dải tuần cùng các buổi uống sẽ hiện tại đây để bạn theo dõi và bấm Đã dùng.';

describe('resolveTourSteps', () => {
  it('TC-863: giữ nguyên 4 bước của Thành viên khi đã có màn hình Hôm nay', () => {
    const steps = resolveTourSteps('member', { hasTodayShell: true });
    expect(steps).toHaveLength(4);
    expect(steps).toEqual(tourStepsForRole('member'));
  });

  it('TC-863: khi Thành viên chưa có .today-shell thì giữ 4 bước, giữ tiêu đề Liều trong tuần và đổi lời dẫn bước 2', () => {
    const baseSteps = tourStepsForRole('member');
    const originalBody = baseSteps[1]!.body;

    const steps = resolveTourSteps('member', { hasTodayShell: false });

    expect(steps).toHaveLength(4);
    expect(steps[0]).toEqual(baseSteps[0]);
    expect(steps[1]).toEqual({
      ...baseSteps[1]!,
      title: 'Liều trong tuần',
      body: UNLINKED_MEMBER_TODAY_BODY,
    });
    expect(steps[2]).toEqual(baseSteps[2]);
    expect(steps[3]).toEqual(baseSteps[3]);
    expect(tourStepsForRole('member')[1]!.body).toBe(originalBody);
  });

  it('TC-863: giữ nguyên 7 bước của Chủ hộ và Đồng quản lý ngay cả khi chưa có .today-shell', () => {
    for (const role of ['owner', 'co_manager'] as const) {
      const steps = resolveTourSteps(role, { hasTodayShell: false });
      expect(steps).toHaveLength(7);
      expect(steps).toEqual(tourStepsForRole(role));
    }
  });
});
