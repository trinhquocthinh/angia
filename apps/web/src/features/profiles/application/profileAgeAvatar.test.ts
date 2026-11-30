import { describe, expect, it } from 'vitest';
import { resolveProfileAgeAvatar } from './profileAgeAvatar';

describe('Bộ avatar hồ sơ theo nhóm độ tuổi', () => {
  it('chọn đúng nhóm trẻ em (< 12 tuổi), thanh niên (12–29), trưởng thành (30–59) và cao tuổi (>= 60)', () => {
    expect(resolveProfileAgeAvatar(2020, 2026)).toEqual({
      group: 'child',
      src: '/images/profile-sections/avatar-child.svg',
    });
    expect(resolveProfileAgeAvatar(2015, 2026)?.group).toBe('child');
    expect(resolveProfileAgeAvatar(2014, 2026)).toEqual({
      group: 'youth',
      src: '/images/profile-sections/avatar-youth.svg',
    });
    expect(resolveProfileAgeAvatar(1997, 2026)?.group).toBe('youth');
    expect(resolveProfileAgeAvatar(1996, 2026)).toEqual({
      group: 'adult',
      src: '/images/profile-sections/avatar-adult.svg',
    });
    expect(resolveProfileAgeAvatar(1967, 2026)?.group).toBe('adult');
    expect(resolveProfileAgeAvatar(1966, 2026)).toEqual({
      group: 'senior',
      src: '/images/profile-sections/avatar-senior.svg',
    });
    expect(resolveProfileAgeAvatar(1950, 2026)?.group).toBe('senior');
  });

  it('trả về null khi chưa có năm sinh hoặc năm sinh vượt năm hiện tại', () => {
    expect(resolveProfileAgeAvatar(null, 2026)).toBeNull();
    expect(resolveProfileAgeAvatar(2030, 2026)).toBeNull();
  });
});
