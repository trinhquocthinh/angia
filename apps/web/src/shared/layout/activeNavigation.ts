import type { NavigationItemId } from './navigationItems';

// Màn con giữ mục cha được chọn; hai màn ở / phân biệt bằng search.view hoặc trạng thái ẩn Liều trong tuần.
export function activeNavigation(
  pathname: string,
  view: unknown,
  options: { showToday?: boolean } = {},
): NavigationItemId {
  const showToday = options.showToday ?? true;
  if (pathname === '/') return !showToday || view === 'profiles' ? 'profiles' : 'today';
  if (pathname === '/upload' || /^\/review(?:\/|$)/.test(pathname)) return 'documents';
  if (/^\/(profiles|my-profile)(?:\/|$)/.test(pathname)) return 'profiles';
  if (/^\/(family|account|notifications)(?:\/|$)/.test(pathname)) return 'household';
  return showToday ? 'today' : 'profiles';
}
