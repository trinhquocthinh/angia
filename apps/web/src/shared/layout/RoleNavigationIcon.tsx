import type { NavigationItemId } from './navigationItems';

const NAV_ICON_SRC: Record<NavigationItemId, string> = {
  today: '/icons/mobile-nav-today-3d.png',
  profiles: '/icons/mobile-nav-profiles-3d.png',
  documents: '/icons/mobile-nav-documents-3d.png',
  household: '/icons/mobile-nav-household-3d.png',
};

// Bộ icon 3D đất sét đồng bộ bảng màu AN GEN cho thanh điều hướng di động.
export function RoleNavigationIcon({ id, active }: { id: NavigationItemId; active: boolean }) {
  return (
    <img
      className="role-navigation-icon"
      src={NAV_ICON_SRC[id]}
      width="28"
      height="28"
      decoding="sync"
      data-active={active}
      alt=""
    />
  );
}
