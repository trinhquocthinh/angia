const ADMIN_ICON_SRC = {
  'system-admin': '/images/admin/system-admin-3d.png',
  'ai-budget': '/images/admin/ai-budget-3d.png',
  'ai-billing': '/images/admin/ai-billing-3d.png',
  'ai-routing': '/images/admin/ai-routing-3d.png',
  'scan-quota': '/images/admin/scan-quota-3d.png',
  registration: '/images/admin/registration-3d.png',
  'founding-invite': '/images/admin/founding-invite-3d.png',
  accounts: '/images/admin/accounts-3d.png',
  families: '/images/admin/families-3d.png',
  'profile-links': '/images/admin/profile-links-3d.png',
  'security-shield': '/images/admin/security-shield-3d.png',
  stats: '/images/admin/stats-3d.png',
  'audit-history': '/images/admin/audit-history-3d.png',
} as const;

export type AdminClayIconName = keyof typeof ADMIN_ICON_SRC;

// Icon 3D đất sét đồng bộ phong cách Warm Clay Bento (không nền/viền bọc).
export function AdminClayIcon({
  name,
  size = 40,
  className = '',
}: {
  name: AdminClayIconName;
  size?: number;
  className?: string;
}) {
  return (
    <img
      src={ADMIN_ICON_SRC[name]}
      alt=""
      width={size}
      height={size}
      loading="lazy"
      decoding="async"
      className={`profile-clay-icon select-none ${className}`.trim()}
      style={{ width: size, height: size }}
    />
  );
}
