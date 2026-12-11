import { readInvitationToken } from './readInvitationToken';

let pendingProfileLink: string | null = null;

// SPEC-040 (E37-S4): chỉ giữ token liên kết trong RAM (không lưu sessionStorage/localStorage) và xóa khỏi URL.
export function capturePendingProfileLinkToken(
  location: Pick<Location, 'pathname' | 'search' | 'hash'>,
  history: Pick<History, 'state' | 'replaceState'>,
): void {
  if (location.pathname !== '/link-invite') return;
  const token = readInvitationToken(location.hash);
  if (token) pendingProfileLink = token;
  if (location.hash) {
    history.replaceState(history.state, '', `/link-invite${location.search}`);
  }
}

export function setPendingProfileLinkToken(token: string): void {
  pendingProfileLink = token;
}

export function readPendingProfileLinkToken(): string | null {
  return pendingProfileLink;
}

export function clearPendingProfileLinkToken(): void {
  pendingProfileLink = null;
}
