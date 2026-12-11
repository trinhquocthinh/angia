import { Link } from '@tanstack/react-router';
import { readPendingInvitation } from '@src/features/household/application/pendingHouseholdInvitation';
import { readPendingProfileLinkToken } from '@src/features/profiles/application/pendingProfileLinkToken';
import { startGoogleOAuthWithInvite } from '../infrastructure/pendingInviteCookieClient';

export function LoginAlternative() {
  return (
    <div className="login-alternative">
      <div className="login-divider">
        <span>Hoặc tiếp tục với</span>
      </div>
      <div className="login-sso-grid">
        <a
          className="login-sso-btn login-google"
          href="/api/auth/google/login"
          onClick={(event) => {
            if (!readPendingInvitation() && !readPendingProfileLinkToken()) return;
            event.preventDefault();
            void startGoogleOAuthWithInvite();
          }}
        >
          <img src="/images/login/google.svg" width="24" height="24" alt="" />
          <span>
            <span className="sr-only sm:not-sr-only">Đăng nhập bằng </span>Google
          </span>
        </a>
        <a className="login-sso-btn login-authentik" href="/api/auth/login">
          <picture>
            <source media="(min-width: 1024px)" srcSet="/images/login/authentik-desktop.svg" />
            <img src="/images/login/authentik-mobile.svg" width="24" height="24" alt="" />
          </picture>
          <span>
            <span className="sr-only sm:not-sr-only">Đăng nhập bằng </span>Authentik
          </span>
        </a>
      </div>
      <p className="login-registration">
        Chưa có tài khoản? <Link to="/register">Tạo tài khoản</Link>
      </p>
    </div>
  );
}
