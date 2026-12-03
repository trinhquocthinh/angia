import { describe, expect, it } from 'vitest';
import { buildOnboardingSteps } from './buildOnboardingSteps';

describe('Checklist khởi đầu 4 bước', () => {
  it('mới tạo nhà thì bước 1 xong và bước 2 (Thêm thành viên) là bước hiện tại', () => {
    const state = buildOnboardingSteps({
      hasFamily: true,
      profilesCount: 0,
      hasLinkedMember: false,
      linkSkipped: false,
      hasMedicationData: false,
    });
    expect(state.completedCount).toBe(1);
    expect(state.totalCount).toBe(4);
    expect(state.activeStepId).toBe('add-member');
    expect(state.allDone).toBe(false);
  });

  it('bỏ qua liên kết tài khoản thì chuyển sang bước Tạo đơn thuốc đầu tiên', () => {
    const state = buildOnboardingSteps({
      hasFamily: true,
      profilesCount: 1,
      hasLinkedMember: false,
      linkSkipped: true,
      hasMedicationData: false,
    });
    expect(state.completedCount).toBe(3);
    expect(state.activeStepId).toBe('first-prescription');
    expect(state.allDone).toBe(false);
  });

  it('hoàn tất cả 4 bước khi đã có đơn thuốc đầu tiên', () => {
    const state = buildOnboardingSteps({
      hasFamily: true,
      profilesCount: 2,
      hasLinkedMember: true,
      linkSkipped: false,
      hasMedicationData: true,
    });
    expect(state.completedCount).toBe(4);
    expect(state.activeStepId).toBeNull();
    expect(state.allDone).toBe(true);
  });
});
