import { Link } from '@tanstack/react-router';

function formatTodayDate() {
  return new Intl.DateTimeFormat('vi-VN', {
    timeZone: 'Asia/Ho_Chi_Minh',
    weekday: 'long',
    day: '2-digit',
    month: '2-digit',
  }).format(new Date());
}

export function TodayHeader({ main }: { main: boolean }) {
  return (
    <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div className="flex min-w-0 flex-col gap-2">
        <span className="reminder-pill self-start">
          <span className="capitalize">{formatTodayDate()}</span>
        </span>
        <h1 className="auth-heading text-heading-1 font-semibold tracking-tight text-accent">Liều hôm nay</h1>
      </div>
      {/* Chủ hộ đã có lối vào Hồ sơ ở điều hướng chính, chỉ người chưa liên kết cần lối tắt này. */}
      {!main && (
        <Link to="/" search={{ view: 'profiles' }} className="elder-hide today-header-link">
          Quản lý liên kết hồ sơ
        </Link>
      )}
    </header>
  );
}
