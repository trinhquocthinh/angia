import type { GuideSection } from '../domain/guideTypes.js';
import type { TourRole } from '../domain/tourRole.js';
import { CO_MANAGER_SECTIONS, OWNER_SECTIONS } from './guideMainContent.js';
import { MEMBER_SECTIONS } from './guideMemberContent.js';

interface GuideRoleOption {
  role: TourRole;
  label: string;
  shortLabel: string;
  summary: string;
}

export const GUIDE_ROLE_OPTIONS: readonly GuideRoleOption[] = [
  {
    role: 'owner',
    label: 'Chủ hộ (đầy đủ quyền)',
    shortLabel: 'Chủ hộ',
    summary:
      'Người lập hoặc nhận chuyển giao nhà: quản lý toàn bộ hồ sơ sức khỏe, giấy tờ, thành viên và nắm quyền Trao quyền Chủ hộ hoặc Xoá nhà.',
  },
  {
    role: 'co_manager',
    label: 'Đồng quản lý',
    shortLabel: 'Đồng quản lý',
    summary:
      'Người chăm sóc chính cùng Chủ hộ: có đầy đủ quyền quản lý hồ sơ, duyệt giấy tờ và quản lý thành viên (trừ Trao quyền Chủ hộ và Xoá nhà).',
  },
  {
    role: 'member',
    label: 'Thành viên',
    shortLabel: 'Thành viên',
    summary:
      'Người thân dùng tài khoản riêng: xem lịch uống thuốc, bấm Đã dùng, xem Hồ sơ của tôi, tự ghi mục Đau nhức và chủ động quản lý quyền dữ liệu cá nhân.',
  },
];

const GUIDE_SECTIONS_BY_ROLE: Record<TourRole, readonly GuideSection[]> = {
  owner: OWNER_SECTIONS,
  co_manager: CO_MANAGER_SECTIONS,
  member: MEMBER_SECTIONS,
};

export function guideRoleSummary(role: TourRole): string {
  const matched = GUIDE_ROLE_OPTIONS.find((option) => option.role === role);
  return matched ? matched.summary : GUIDE_ROLE_OPTIONS[0]!.summary;
}

export function guideSectionsForRole(role: TourRole): readonly GuideSection[] {
  return GUIDE_SECTIONS_BY_ROLE[role];
}
