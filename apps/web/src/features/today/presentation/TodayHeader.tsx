import { Link } from '@tanstack/react-router';

export function TodayHeader({ main }: { main: boolean }) {
  return (
    <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div className="flex min-w-0 flex-col gap-1">
        <h1 className="auth-heading text-heading-1 font-semibold tracking-tight text-text-primary">
          Liều trong tuần
        </h1>
        <p className="text-body text-text-secondary">
          {main
            ? 'Xem theo mốc buổi và giờ để chuẩn bị thuốc cho cả nhà cùng lúc.'
            : 'Xem theo mốc buổi và giờ thuốc của bạn trong tuần.'}
        </p>
      </div>
      {!main && (
        <Link to="/" search={{ view: 'profiles' }} className="elder-hide today-header-link">
          Quản lý liên kết hồ sơ
        </Link>
      )}
    </header>
  );
}
