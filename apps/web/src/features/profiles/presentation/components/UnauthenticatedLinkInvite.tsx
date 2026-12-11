import { Link } from '@tanstack/react-router';
import { startGoogleOAuthWithInvite } from '@src/features/account/infrastructure/pendingInviteCookieClient';

// Màn chào trước đăng nhập khi người thân mở 1-Link trên máy riêng (Stitch Màn 5, SPEC-040 / SPEC-060a).
export function UnauthenticatedLinkInvite() {
  return (
    <section className="flex flex-col gap-5">
      <div>
        <h1 className="auth-heading text-heading-1 font-semibold text-accent">
          Bạn nhận được lời mời tham gia AN GEN
        </h1>
        <p className="mt-2 text-body text-text-secondary">
          Đăng nhập hoặc tạo tài khoản để xem chi tiết hồ sơ sức khỏe được mời và xác nhận đồng ý.
        </p>
      </div>
      <div className="flex flex-col gap-3">
        <button
          type="button"
          onClick={() => void startGoogleOAuthWithInvite()}
          className="inline-flex min-h-12 cursor-pointer items-center justify-center gap-2 rounded-2xl bg-accent px-5 text-button-primary font-semibold text-on-accent shadow-stitch-sm transition-colors hover:bg-accent-hover"
        >
          Tiếp tục với Google
        </button>
        <Link
          to="/login"
          className="inline-flex min-h-12 items-center justify-center rounded-2xl border border-border bg-surface px-5 text-button-secondary font-semibold text-accent transition-colors hover:bg-accent-soft"
        >
          Đăng nhập bằng tài khoản AN GEN
        </Link>
        <Link
          to="/register"
          className="inline-flex min-h-12 items-center justify-center rounded-2xl border border-border bg-bg px-5 text-button-secondary font-semibold text-text-primary transition-colors hover:bg-accent-soft"
        >
          Tạo tài khoản mới
        </Link>
      </div>
    </section>
  );
}
