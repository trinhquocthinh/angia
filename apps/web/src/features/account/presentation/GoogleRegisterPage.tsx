import { useQueryClient } from '@tanstack/react-query';
import { useNavigate } from '@tanstack/react-router';
import { completeAccountAccess } from '../application/completeAccountAccess';
import { useGoogleRegistrationForm } from '../application/useGoogleRegistrationForm';
import { fetchCurrentLegal } from '../infrastructure/fetchCurrentLegal';
import { fetchGooglePending } from '../infrastructure/fetchGooglePending';
import {
  clearPendingInviteCookieClient,
  restorePendingInviteFromCookie,
} from '../infrastructure/pendingInviteCookieClient';
import { submitGoogleRegistration } from '../infrastructure/submitGoogleRegistration';
import { GooglePendingExpiredNotice } from './GooglePendingExpiredNotice';
import { GoogleRegisterForm } from './GoogleRegisterForm';
import { LoginLayout } from './LoginLayout';
import { PendingInvitationNotice } from './PendingInvitationNotice';
import { RegistrationClosedNotice } from './RegistrationClosedNotice';
import { RegistrationFooter } from './RegistrationFooter';
import { RegistrationHeading } from './RegistrationHeading';
import './registration-form.css';

export function GoogleRegisterPage() {
  const client = useQueryClient();
  const navigate = useNavigate();
  const { form, submit, pending, pendingExpired, loadingPending, legal, loadingLegal, error, closed } =
    useGoogleRegistrationForm(
      fetchGooglePending,
      submitGoogleRegistration,
      fetchCurrentLegal,
      () => completeAccountAccess((options) => client.invalidateQueries(options), navigate),
      restorePendingInviteFromCookie,
      clearPendingInviteCookieClient,
    );
  return (
    <LoginLayout titleId="google-register-title" clayIcons>
      <RegistrationHeading
        titleId="google-register-title"
        title="Hoàn tất tạo tài khoản"
        subtitle="Xác nhận thông tin trước khi bắt đầu sổ tay sức khỏe gia đình."
      />
      {pendingExpired ? (
        <GooglePendingExpiredNotice />
      ) : (
        <>
          <PendingInvitationNotice />
          {closed && <RegistrationClosedNotice />}
          <GoogleRegisterForm
            form={form}
            email={pending?.email}
            legal={legal}
            disabled={!legal || loadingLegal || loadingPending || !pending}
            error={error}
            onSubmit={submit}
          />
          <RegistrationFooter />
        </>
      )}
    </LoginLayout>
  );
}
