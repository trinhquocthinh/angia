import { Link } from '@tanstack/react-router';

export function GooglePendingExpiredNotice() {
  return (
    <div className="flex flex-col gap-5">
      <p role="alert" className="rounded-xl border border-danger/45 bg-bg p-4 text-body text-text-primary">
        Phiên đăng nhập Google đã hết hạn hoặc không hợp lệ. Vui lòng đăng nhập lại bằng Google để tiếp tục.
      </p>
      <Link to="/login" className="login-submit flex items-center justify-center no-underline">
        Quay lại đăng nhập
      </Link>
    </div>
  );
}
