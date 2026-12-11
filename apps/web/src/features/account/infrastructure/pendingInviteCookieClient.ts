import { apiClient } from '@src/shared/api/apiClient';
import {
  readPendingInvitation,
  setPendingInvitation,
} from '@src/features/household/application/pendingHouseholdInvitation';
import {
  readPendingProfileLinkToken,
  setPendingProfileLinkToken,
} from '@src/features/profiles/application/pendingProfileLinkToken';

export type PendingInviteKind = 'family' | 'profile_link';

async function savePendingInviteCookie(kind: PendingInviteKind, token: string): Promise<void> {
  await apiClient.POST('/api/auth/google/pending-invite', {
    body: { kind, token },
    cache: 'no-store',
  });
}

export async function restorePendingInviteFromCookie(
  signal?: AbortSignal,
): Promise<PendingInviteKind | null> {
  if (readPendingProfileLinkToken()) return 'profile_link';
  if (readPendingInvitation()) return 'family';
  try {
    const { data } = await apiClient.GET('/api/auth/google/pending-invite', {
      cache: 'no-store',
      signal: signal ?? null,
    });
    const pending = data?.pending;
    if (!pending) return null;
    if (pending.kind === 'profile_link') {
      setPendingProfileLinkToken(pending.token);
      return 'profile_link';
    }
    setPendingInvitation(pending.token);
    return 'family';
  } catch {
    return null;
  }
}

export async function clearPendingInviteCookieClient(): Promise<void> {
  try {
    await apiClient.DELETE('/api/auth/google/pending-invite', { cache: 'no-store' });
  } catch {
    // Bỏ qua lỗi mạng khi dọn cookie phụ để không chặn luồng chính.
  }
}

export async function startGoogleOAuthWithInvite(): Promise<void> {
  const profileLink = readPendingProfileLinkToken();
  const household = readPendingInvitation();
  try {
    if (profileLink) await savePendingInviteCookie('profile_link', profileLink);
    else if (household) await savePendingInviteCookie('family', household);
  } catch {
    // Không chặn luồng Google OAuth nếu mạng chập chờn khi đặt cookie phụ.
  }
  window.location.assign('/api/auth/google/login');
}
