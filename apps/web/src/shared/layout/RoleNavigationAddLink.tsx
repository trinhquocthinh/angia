import { Link } from '@tanstack/react-router';

// Nút dấu cộng chính giữa thanh điều hướng di động giúp thêm đơn thuốc nhanh (vai trò chính chủ).
export function RoleNavigationAddLink({ active }: { active: boolean }) {
  return (
    <Link
      to="/upload"
      aria-label="Thêm đơn thuốc"
      title="Thêm đơn thuốc"
      aria-current={active ? 'page' : undefined}
      data-active={active}
      className="role-navigation-add"
    >
      <span className="role-navigation-add-circle" aria-hidden="true">
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path d="M12 5v14M5 12h14" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
        </svg>
      </span>
      <span className="sr-only">Thêm đơn thuốc</span>
    </Link>
  );
}
