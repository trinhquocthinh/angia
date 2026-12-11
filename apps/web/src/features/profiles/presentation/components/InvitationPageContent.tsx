import { useNavigate } from '@tanstack/react-router';
import { clearPendingInviteCookieClient } from '@src/features/account/infrastructure/pendingInviteCookieClient';
import { useLinkInvitation } from '../../application/useLinkInvitation';
import { createInvitationRepository } from '../../infrastructure/createInvitationRepository';
import { InvitationContent } from './InvitationContent';

const repository = createInvitationRepository();

export function InvitationPageContent({
  token,
  accountName,
  csrfToken,
}: {
  token: string | null;
  accountName: string;
  csrfToken: string;
}) {
  const navigate = useNavigate();
  const workspace = useLinkInvitation(
    repository,
    token,
    csrfToken,
    (target) => {
      void navigate({ to: target, replace: true });
    },
    clearPendingInviteCookieClient,
  );
  return <InvitationContent workspace={workspace} accountName={accountName} />;
}
