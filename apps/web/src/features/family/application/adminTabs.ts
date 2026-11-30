import type { AdminTabKey } from './parseAdminTab';

const ADMIN_TABS = [
  { key: 'overview', label: 'Tổng quan & AI', subtitle: 'Chi phí, OCR & hạn mức', icon: 'ai-budget' },
  {
    key: 'families',
    label: 'Gia đình & Tài khoản',
    subtitle: 'Đăng ký, lời mời & thành viên',
    icon: 'families',
  },
  { key: 'stats', label: 'Thống kê', subtitle: 'Số liệu 12 tuần không định danh', icon: 'stats' },
  { key: 'audit', label: 'Nhật ký quản trị', subtitle: 'Lịch sử thao tác hệ thống', icon: 'audit-history' },
] as const;

export type AdminTabItem = (typeof ADMIN_TABS)[number] & { key: AdminTabKey };

export function adminTabs(): readonly AdminTabItem[] {
  return ADMIN_TABS;
}
