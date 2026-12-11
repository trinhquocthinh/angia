import { InvitationManagerHeader } from './InvitationManagerHeader';
import { InvitationManagerActions } from './InvitationManagerActions';
import { InvitationManagerNote } from './InvitationManagerNote';
import type { InvitationCreated, InvitationRole } from '../../application/invitationPorts';
import { InvitationCopyField } from './InvitationCopyField';
import { InvitationIcon } from './InvitationIcon';
import { InvitationRoleSelector } from './InvitationRoleSelector';
type Props = {
  name: string;
  role?: InvitationRole;
  setRole?: (role: InvitationRole) => void;
  invitationState: 'none' | 'active' | 'uncertain';
  created: InvitationCreated | null;
  pending: boolean;
  error: Error | null;
  message: string;
  create: () => Promise<void>;
  revoke: () => Promise<void>;
  close: () => void;
};
export function InvitationManagerBody({
  name,
  role = 'member',
  setRole,
  invitationState,
  created,
  pending,
  error,
  message,
  create,
  revoke,
  close,
}: Props) {
  return (
    <div className="flex min-h-full flex-col">
      <div className="flex-1 p-6 sm:p-8">
        <InvitationManagerHeader name={name} onClose={close} />
        <InvitationManagerNote />
        <InvitationRoleSelector
          name={name}
          role={role}
          disabled={pending}
          onChange={(next) => setRole?.(next)}
        />
        {created && <InvitationCopyField key={created.url} created={created} name={name} />}
        <InvitationManagerActions
          invitationState={invitationState}
          pending={pending}
          create={create}
          revoke={revoke}
        />
        <p role="status" aria-live="polite" className="mt-4 text-body text-accent">
          {message}
        </p>
        {error && (
          <p role="alert" className="mt-4 text-body text-danger">
            {error.message}
          </p>
        )}
      </div>
      <footer className="flex items-start gap-3 border-t border-border bg-accent-soft p-6 text-text-secondary">
        <span className="text-accent">
          <InvitationIcon name="shield" />
        </span>
        <div>
          <p className="text-body font-semibold">Quyền riêng tư trong An Gen</p>
          <p className="mt-1 text-body ">Người xác nhận phải đăng nhập bằng chính tài khoản của họ.</p>
        </div>
      </footer>
    </div>
  );
}
