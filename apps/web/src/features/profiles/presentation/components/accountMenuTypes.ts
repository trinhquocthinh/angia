import type { ProfileSession } from '../../application/ports';
export type AccountMenuProps = {
  session: ProfileSession;
  // 'desktop': chỉ hiện trên desktop (thành viên không có bảng đi nhanh), di động đã có mục Nhà ở thanh đáy.
  showHouseholdLink?: boolean | 'desktop' | undefined;
  pending: boolean;
  error: boolean;
  onLogout: () => void;
};
export type AccountMenuAnchor = { top: number; right: number };
