import { describe, expect, it } from 'vitest';
import { tourStepsForRole } from './tourSteps';

const FORBIDDEN_MEDICAL_WORDS = [
  'tốt',
  'xấu',
  'bất thường',
  'bình thường',
  'ổn định',
  'cải thiện',
  'nặng',
  'đỡ',
  'nguy hiểm',
];

describe('tourStepsForRole', () => {
  it('TC-863: Chủ hộ có 7 bước đa màn hình, nêu đủ tính năng Hồ sơ, up ảnh che thông tin và mời thành viên', () => {
    const steps = tourStepsForRole('owner');
    expect(steps).toHaveLength(7);
    expect(steps[0]?.title).toBe('Chào mừng Chủ hộ đến với AN GEN');
    expect(steps.map((step) => step.route)).toEqual([
      'today',
      'today',
      'profiles',
      'profile-features',
      'review',
      'household',
      'today',
    ]);
    expect(steps.map((step) => step.anchor)).toEqual([
      null,
      'today-workspace',
      'profiles-create',
      'profile-directory',
      'documents-upload',
      'household-invite',
      'nav-account',
    ]);
    expect(steps[2]?.title).toBe('Tạo hồ sơ & đồng thuận');
    expect(steps[3]?.title).toBe('Các tính năng trong Hồ sơ');
    for (const feature of [
      'Thuốc đang dùng',
      'Nhắc thuốc',
      'Huyết áp & Đường huyết',
      'Kết quả xét nghiệm',
      'Nhiệt độ',
      'Sổ đau nhức',
      'Lịch tái khám',
      'Dòng thời gian',
      'Tóm tắt đi khám',
      'Người giám hộ',
    ]) {
      expect(steps[3]?.body).toContain(feature);
    }
    expect(steps[4]?.title).toBe('Cách chụp & tải ảnh giấy tờ');
    expect(steps[4]?.body).toContain('Chụp / chọn ảnh');
    expect(steps[4]?.body).toContain('che thông tin cá nhân ngay trên máy trước khi tải lên');
    expect(steps[5]?.title).toBe('Cách mời thành viên');
    expect(steps[5]?.body).toContain('+ Mời người thân');
    expect(steps[5]?.body).toContain('Chủ hộ');
    expect(steps[6]?.title).toBe('Thông báo & Cài đặt tài khoản');
  });

  it('TC-863: Đồng quản lý có 7 bước, bước 5 nêu BR-041 và bước 6 không nêu quyền Chủ hộ', () => {
    const steps = tourStepsForRole('co_manager');
    expect(steps).toHaveLength(7);
    expect(steps[0]?.title).toBe('Chào mừng Đồng quản lý đến với AN GEN');
    expect(steps.map((step) => step.route)).toEqual([
      'today',
      'today',
      'profiles',
      'profile-features',
      'review',
      'household',
      'today',
    ]);
    expect(steps.map((step) => step.anchor)).toEqual([
      null,
      'today-workspace',
      'profiles-create',
      'profile-directory',
      'documents-upload',
      'household-invite',
      'nav-account',
    ]);
    expect(steps[4]?.body).toContain('che thông tin cá nhân ngay trên máy trước khi tải lên');
    expect(steps[5]?.body).toContain('+ Mời người thân');
    expect(steps[5]?.body).not.toContain('Chủ hộ');
  });

  it('TC-863: Thành viên có 4 bước và không đi qua màn hình Giấy tờ hay Nhà của tôi', () => {
    const steps = tourStepsForRole('member');
    expect(steps).toHaveLength(4);
    expect(steps[0]?.title).toBe('Chào mừng đến với AN GEN');
    expect(steps.map((step) => step.route)).toEqual(['today', 'today', 'member-profile', 'today']);
    expect(steps.map((step) => step.anchor)).toEqual([
      null,
      'today-workspace',
      'self-profile-tabs',
      'nav-notifications',
    ]);
    expect(steps.some((step) => step.route === 'review' || step.route === 'household')).toBe(false);
    expect(steps[2]?.title).toBe('Các tính năng trong Hồ sơ của tôi');
    expect(steps[2]?.body).toContain('quyền đồng thuận');
    expect(steps[3]?.title).toBe('Thông báo & Tài khoản');
  });

  it('BR-033: không bước nào chứa từ ngữ đánh giá y tế hoặc chẩn đoán', () => {
    const allSteps = [
      ...tourStepsForRole('owner'),
      ...tourStepsForRole('co_manager'),
      ...tourStepsForRole('member'),
    ];
    for (const step of allSteps) {
      const text = `${step.title} ${step.body}`.toLowerCase();
      for (const word of FORBIDDEN_MEDICAL_WORDS) {
        expect(text).not.toContain(word);
      }
    }
  });
});
