import { readPendingInvitation } from '@src/features/household/application/pendingHouseholdInvitation';
import { usePublicRegistrationOpen } from '../application/usePublicRegistrationOpen';
import { fetchRegistrationOpen } from '../infrastructure/fetchRegistrationOpen';

export function PendingInvitationNotice({ showSsoNotice = false }: { showSsoNotice?: boolean }) {
  const hasInvitation = readPendingInvitation() !== null;
  const registrationOpen = usePublicRegistrationOpen(fetchRegistrationOpen, showSsoNotice && hasInvitation);
  if (!hasInvitation) return null;
  if (!showSsoNotice) {
    return (
      <p
        role="status"
        className="registration-closed-notice mb-6 rounded-xl border border-border bg-bg p-4 text-body text-text-primary"
      >
        Đăng nhập hoặc tạo tài khoản để nhận lời mời.
      </p>
    );
  }
  return (
    <div
      role="status"
      className="registration-closed-notice mt-5 mb-6 flex flex-col gap-2 rounded-xl border border-border bg-bg p-4 text-body text-text-primary"
    >
      <p>Đăng nhập hoặc tạo tài khoản để nhận lời mời.</p>
      <p className="text-caption text-text-secondary">
        Sau khi đăng nhập Google, hãy mở lại link lời mời — không bấm Tạo nhà mới.
      </p>
      {!registrationOpen && (
        <p className="text-caption font-medium text-text-primary">
          Hệ thống đang tắt mở đăng ký tự do. Nếu chưa có tài khoản, hãy dùng mật khẩu hoặc bấm &quot;Tạo tài
          khoản&quot; để nhận lời mời.
        </p>
      )}
    </div>
  );
}
