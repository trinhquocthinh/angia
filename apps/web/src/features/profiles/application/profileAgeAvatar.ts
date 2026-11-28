import { currentVietnamYear } from './currentVietnamYear';

type ProfileAgeGroup = 'child' | 'youth' | 'adult' | 'senior';

type ProfileAgeAvatarAsset = {
  group: ProfileAgeGroup;
  src: string;
};

const AVATAR_BY_GROUP: Record<ProfileAgeGroup, string> = {
  child: '/images/profile-sections/avatar-child.svg',
  youth: '/images/profile-sections/avatar-youth.svg',
  adult: '/images/profile-sections/avatar-adult.svg',
  senior: '/images/profile-sections/avatar-senior.svg',
};

/** Chọn avatar đất sét theo nhóm tuổi của hồ sơ; trả về null nếu chưa có năm sinh hợp lệ. */
export function resolveProfileAgeAvatar(
  birthYear: number | null,
  referenceYear = currentVietnamYear(),
): ProfileAgeAvatarAsset | null {
  if (birthYear === null) return null;
  const age = referenceYear - birthYear;
  if (age < 0) return null;
  const group: ProfileAgeGroup = age < 12 ? 'child' : age < 30 ? 'youth' : age < 60 ? 'adult' : 'senior';
  return { group, src: AVATAR_BY_GROUP[group] };
}
