import { useEffect, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { CURRENT_SESSION_KEY } from '@src/features/auth/application/useCurrentSession';
import type { components } from '@src/shared/api/schema.gen';
import type { InvitationDecision, InvitationReceipt, InvitationRepository } from './invitationPorts';
import { loadInvitation } from './loadInvitation';
import type { InvitationLoadState } from './loadInvitation';
import { clearPendingProfileLinkToken } from './pendingProfileLinkToken';
import { respondToInvitation } from './respondToInvitation';

async function refreshAfterLink(
  client: ReturnType<typeof useQueryClient>,
  outcome: InvitationReceipt['outcome'],
  role: 'member' | 'main',
  signal: AbortSignal,
  onLinked?: (target: '/me/week' | '/') => void,
) {
  await Promise.all([
    client.invalidateQueries({ queryKey: CURRENT_SESSION_KEY }),
    client.invalidateQueries({ queryKey: ['profiles'] }),
  ]);
  if (outcome === 'linked' && onLinked) {
    await client.refetchQueries({ queryKey: CURRENT_SESSION_KEY });
    if (!signal.aborted) {
      const session = client.getQueryData<components['schemas']['MeContextResponse'] | null>(
        CURRENT_SESSION_KEY,
      );
      const effectiveRole = session?.role ?? role;
      onLinked(effectiveRole === 'member' ? '/me/week' : '/');
    }
  }
}

function useClearStaleLink(
  loaded: InvitationLoadState | { state: 'loading' } | { state: 'missing' },
  onClearInviteCookie?: () => Promise<unknown>,
) {
  useEffect(() => {
    if (loaded.state === 'unavailable' || (loaded.state === 'ready' && !loaded.view.canAccept)) {
      clearPendingProfileLinkToken();
      void onClearInviteCookie?.();
    }
  }, [loaded, onClearInviteCookie]);
}

// 'missing': quay về sau đăng nhập không có token trong RAM/fragment; cần mở lại link (SPEC-040).
export function useLinkInvitation(
  repository: InvitationRepository,
  token: string | null,
  csrfToken: string,
  onLinked?: (target: '/me/week' | '/') => void,
  onClearInviteCookie?: () => Promise<unknown>,
) {
  const client = useQueryClient();
  const [loaded, setLoaded] = useState<InvitationLoadState | { state: 'loading' } | { state: 'missing' }>({
    state: token ? 'loading' : 'missing',
  });
  const [receipt, setReceipt] = useState<InvitationReceipt | null>(null);
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);
  const sending = useRef(false);
  const lifecycle = useRef<AbortController | null>(null);
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    lifecycle.current = controller;
    if (token) void loadInvitation(repository, token, controller.signal, setLoaded);
    return () => controller.abort();
  }, [repository, token, retry]);
  useClearStaleLink(loaded, onClearInviteCookie);
  const reload = () => {
    setLoaded({ state: 'loading' });
    setError('');
    setRetry((value) => value + 1);
  };
  const respond = async (decision: InvitationDecision) => {
    const controller = lifecycle.current;
    if (!token || !controller || controller.signal.aborted || sending.current || receipt) return;
    if (loaded.state !== 'ready' || !loaded.view.canAccept) return;
    sending.current = true;
    setPending(true);
    setError('');
    try {
      const result = await respondToInvitation(repository, token, decision, csrfToken, controller.signal);
      if (!result || controller.signal.aborted) return;
      if (result.state === 'receipt') {
        clearPendingProfileLinkToken();
        setReceipt(result.receipt);
        await refreshAfterLink(client, result.receipt.outcome, loaded.view.role, controller.signal, onLinked);
      } else if (result.state === 'unavailable') {
        clearPendingProfileLinkToken();
        void onClearInviteCookie?.();
        setLoaded({ state: 'unavailable' });
      } else if (result.state === 'conflict') reload();
      else setError('Không thể gửi phản hồi. Vui lòng thử lại.');
    } finally {
      if (!controller.signal.aborted) {
        sending.current = false;
        setPending(false);
      }
    }
  };
  return { loaded, receipt, error, pending, respond, retry: reload };
}
