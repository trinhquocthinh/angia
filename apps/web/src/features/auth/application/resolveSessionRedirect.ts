import type { components } from '@src/shared/api/schema.gen';

export function resolveSessionRedirect(
  session: components['schemas']['MeContextResponse'] | null,
  pathname: string,
  hasPendingInvitation = false,
  hasPendingProfileLink = false,
): '/login' | '/waiting' | '/' | '/admin' | '/invite' | '/link-invite' | null {
  if (pathname === '/account/change-password' || pathname === '/verify-email') return null;
  if (
    session &&
    (pathname === '/invite' ||
      pathname === '/link-invite' ||
      pathname === '/account/legal-update' ||
      pathname === '/account/local-password')
  )
    return null;
  if (session && hasPendingProfileLink) return '/link-invite';
  if (session && hasPendingInvitation) return '/invite';
  if (pathname === '/forgot-password' || pathname === '/reset-password') return null;
  if (session && (pathname === '/account' || pathname === '/help')) return null;
  const isAccountRoute = pathname === '/login' || pathname === '/register' || pathname === '/register/google';
  if (!session) {
    if (pathname === '/link-invite' && hasPendingProfileLink) return null;
    return isAccountRoute ? null : '/login';
  }
  if (pathname === '/admin') {
    if (session.account.isSystemAdmin) return null;
    return session.family ? '/' : '/waiting';
  }
  if (session.account.isSystemAdmin && (!session.family || isAccountRoute || pathname === '/waiting')) {
    return '/admin';
  }
  if (!session.family) return pathname === '/waiting' ? null : '/waiting';
  if (isAccountRoute || pathname === '/waiting') return '/';
  return null;
}
