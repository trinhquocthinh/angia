import { readPendingInvitation } from '@src/features/household/application/pendingHouseholdInvitation';
import { readPendingProfileLinkToken } from '@src/features/profiles/application/pendingProfileLinkToken';

export function PendingInvitationNotice({ showSsoNotice = false }: { showSsoNotice?: boolean }) {
  const hasInvitation = readPendingInvitation() !== null || readPendingProfileLinkToken() !== null;
  if (!hasInvitation) return null;
  return (
    <div
      role="status"
      className={`registration-closed-notice ${showSsoNotice ? 'mt-5' : ''} mb-6 flex flex-col gap-1.5 rounded-xl border border-border bg-bg p-4 text-body text-text-primary`}
    >
      <p>Đăng nhập hoặc tạo tài khoản để nhận lời mời.</p>
      {showSsoNotice && (
        <p className="text-caption text-text-secondary">
          Liên kết mời sẽ được giữ nguyên sau khi bạn đăng nhập hoặc đăng ký bằng Google.
        </p>
      )}
    </div>
  );
}
