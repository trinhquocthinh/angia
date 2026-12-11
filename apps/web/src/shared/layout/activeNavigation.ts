import type { NavigationItemId } from './navigationItems';

// Màn con giữ mục cha được chọn; chuẩn hóa GA4 tách /me/week, /me/*, /profiles.
export function activeNavigation(
  pathname: string,
  view: unknown,
  options: { showToday?: boolean } = {},
): NavigationItemId {
  const showToday = options.showToday ?? true;
  if (pathname === '/') return !showToday || view === 'profiles' ? 'profiles' : 'today';
  if (pathname === '/me/week') return showToday ? 'today' : 'profiles';
  if (pathname === '/upload' || /^\/review(?:\/|$)/.test(pathname)) return 'documents';
  if (/^\/(profiles|my-profile|me)(?:\/|$)/.test(pathname)) return 'profiles';
  if (/^\/(family|account|notifications)(?:\/|$)/.test(pathname)) return 'household';
  return showToday ? 'today' : 'profiles';
}
