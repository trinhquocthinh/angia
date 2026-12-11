import { ModalDialog } from '@src/shared/ui/ModalDialog';
import type { LinkableAccount, ProfileRequest, ProfileSession } from '../../application/ports';
import { NewProfileForm } from './NewProfileForm';
import { NewProfileHeader } from './NewProfileHeader';

type Props = {
  session: ProfileSession;
  accounts: LinkableAccount[];
  accountsLoading: boolean;
  accountsError: boolean;
  defaultAssignCreatorAsRecipient?: boolean;
  retry: () => void;
  pending: boolean;
  onSave: (body: ProfileRequest) => Promise<unknown>;
  onClose: () => void;
};

// Tạo hồ sơ: modal giữa màn hình ở desktop (width lg khớp hàng Tên + Năm sinh), bottom sheet ở mobile.
export function NewProfileDialog({
  session,
  pending,
  onClose,
  defaultAssignCreatorAsRecipient,
  ...form
}: Props) {
  const familyName = session.family?.name;
  return (
    <ModalDialog labelledBy="new-profile-title" onCancel={onClose} pending={pending} width="lg">
      {session.role === 'main' ? (
        <NewProfileForm
          key={`${session.account.id}:${session.family?.id ?? ''}`}
          familyName={familyName}
          currentAccountId={session.account.id}
          currentAccountName={session.account.displayName}
          {...(defaultAssignCreatorAsRecipient !== undefined
            ? { initial: { assignCreatorAsRecipient: defaultAssignCreatorAsRecipient } }
            : {})}
          pending={pending}
          onClose={onClose}
          {...form}
        />
      ) : (
        <>
          <NewProfileHeader
            titleId="new-profile-title"
            step={1}
            familyName={familyName}
            showStepper={false}
            pending={pending}
            onClose={onClose}
          />
          <p role="alert" className="px-6 py-6 text-body max-md:px-5">
            Chỉ người chăm sóc chính có thể tạo hồ sơ sức khỏe.
          </p>
        </>
      )}
    </ModalDialog>
  );
}
