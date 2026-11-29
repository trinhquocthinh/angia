import type { GuideSection } from '../domain/guideTypes.js';
import type { TourRole } from '../domain/tourRole.js';
import { CO_MANAGER_SECTIONS, OWNER_SECTIONS } from './guideMainContent.js';
import { MEMBER_SECTIONS } from './guideMemberContent.js';

interface GuideRoleOption {
  role: TourRole;
  label: string;
  shortLabel: string;
}

export const GUIDE_ROLE_OPTIONS: readonly GuideRoleOption[] = [
  { role: 'owner', label: 'Chủ hộ (đầy đủ quyền)', shortLabel: 'Chủ hộ' },
  { role: 'co_manager', label: 'Đồng quản lý', shortLabel: 'Đồng quản lý' },
  { role: 'member', label: 'Thành viên', shortLabel: 'Thành viên' },
];

const GUIDE_SECTIONS_BY_ROLE: Record<TourRole, readonly GuideSection[]> = {
  owner: OWNER_SECTIONS,
  co_manager: CO_MANAGER_SECTIONS,
  member: MEMBER_SECTIONS,
};

export function guideSectionsForRole(role: TourRole): readonly GuideSection[] {
  return GUIDE_SECTIONS_BY_ROLE[role];
}
