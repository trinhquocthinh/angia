import { useEffect, useState } from 'react';
import { useLocation } from '@tanstack/react-router';
import { useCurrentSession } from '@src/features/auth/application/useCurrentSession';
import { fetchCurrentSession } from '@src/features/auth/infrastructure/fetchCurrentSession';
import {
  readPendingProfileLinkToken,
  setPendingProfileLinkToken,
} from '../application/pendingProfileLinkToken';
import { readInvitationToken } from '../application/readInvitationToken';
import { InvitationLayout } from './components/InvitationLayout';
import { InvitationPageContent } from './components/InvitationPageContent';
import { UnauthenticatedLinkInvite } from './components/UnauthenticatedLinkInvite';

export function LinkInvitePage() {
  const { hash } = useLocation();
  const session = useCurrentSession(fetchCurrentSession);
  const hashToken = readInvitationToken(hash ? (hash.startsWith('#') ? hash : `#${hash}`) : '');
  if (hashToken) setPendingProfileLinkToken(hashToken);
  const liveToken = hashToken ?? readPendingProfileLinkToken();
  // Giữ khóa mount ổn định trong lúc xóa RAM token và điều hướng sau khi chấp nhận 1-Link.
  const [stickyToken, setStickyToken] = useState<string | null>(liveToken);
  if (liveToken && liveToken !== stickyToken) setStickyToken(liveToken);
  const token = liveToken ?? stickyToken;

  useEffect(() => {
    if (typeof window !== 'undefined' && window.location.hash) {
      window.history.replaceState(window.history.state, '', `/link-invite${window.location.search}`);
    }
  }, [hash]);

  if (!session.data) {
    if (!token) return null;
    return (
      <InvitationLayout>
        <UnauthenticatedLinkInvite />
      </InvitationLayout>
    );
  }
  return (
    <InvitationLayout>
      <InvitationPageContent
        key={token ?? 'missing'}
        token={token}
        accountName={session.data.account.displayName}
        csrfToken={session.data.csrfToken}
      />
    </InvitationLayout>
  );
}
