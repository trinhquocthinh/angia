import { Link } from '@tanstack/react-router';
import { MemberClayGlyph } from '@src/features/household/presentation/members/MemberClayGlyph';

function formatTodayDate() {
  return new Intl.DateTimeFormat('vi-VN', {
    timeZone: 'Asia/Ho_Chi_Minh',
    weekday: 'long',
    day: '2-digit',
    month: '2-digit',
  }).format(new Date());
}

export function TodayHeader({ familyName, main }: { familyName: string | undefined; main: boolean }) {
  return (
    <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div className="flex min-w-0 flex-col gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="reminder-pill">
            <img
              src="/images/today/today-bell.svg"
              alt=""
              width={18}
              height={18}
              aria-hidden="true"
              className="shrink-0"
            />
            <span className="capitalize">{formatTodayDate()}</span>
          </span>
          {familyName && (
            <span className="elder-hide reminder-pill reminder-pill-muted">
              <MemberClayGlyph name="family-home" size={18} />
              <span className="truncate">{familyName}</span>
            </span>
          )}
        </div>
        <h1 className="auth-heading text-heading-1 font-semibold tracking-tight text-accent">Liều hôm nay</h1>
      </div>
      <Link to="/" search={{ view: 'profiles' }} className="elder-hide today-header-link">
        <img
          src="/images/today/today-family-profiles.svg"
          alt=""
          width={20}
          height={20}
          aria-hidden="true"
          className="shrink-0"
        />
        {main ? 'Hồ sơ gia đình' : 'Quản lý liên kết hồ sơ'}
      </Link>
    </header>
  );
}
