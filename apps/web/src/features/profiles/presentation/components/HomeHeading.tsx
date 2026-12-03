import { TodayHomeLink } from '@src/features/today/presentation/TodayHomeLink';
import { Link } from '@tanstack/react-router';
import { MemberClayGlyph } from '@src/features/household/presentation/members/MemberClayGlyph';

// Đầu trang Hồ sơ gia đình theo chuẩn Stitch 3D Bento v2.0 (Desktop 0bd0bc24 / Mobile 25fdd042).
type Props = {
  familyName: string | undefined;
  subtitle: string;
  canCreate: boolean;
  showToday?: boolean;
};

export function HomeHeading({ familyName, subtitle, canCreate, showToday = true }: Props) {
  return (
    <section className="flex flex-col gap-3">
      {(showToday || familyName) && (
        <div className="elder-hide flex flex-wrap items-center gap-2.5">
          {showToday && <TodayHomeLink />}
          {familyName && (
            <span className="mb-4 inline-flex min-h-btn items-center gap-2 rounded-full bg-surface-container px-3.5 text-caption font-semibold text-text-secondary">
              <MemberClayGlyph name="family-home" size={18} />
              <span className="truncate">{familyName}</span>
            </span>
          )}
        </div>
      )}
      <div className="flex flex-col items-stretch justify-between gap-4 md:flex-row md:items-end lg:gap-6">
        <div className="flex min-w-0 flex-col gap-1.5">
          <div className="elder-hide flex items-center gap-2 text-caption font-semibold tracking-wider text-secondary uppercase">
            <span className="inline-block h-2 w-2 rounded-full bg-secondary" aria-hidden="true" />
            <span>Sổ tay chăm sóc sức khỏe điện tử</span>
          </div>
          <h1 className="auth-heading break-words text-heading-1 font-semibold tracking-tight text-accent sm:text-display">
            Hồ sơ gia đình
          </h1>
          <p className="elder-hide flex flex-wrap items-center gap-2 text-body text-text-secondary">
            {familyName && <span>{familyName}</span>}
            {familyName && (
              <span className="inline-block h-1 w-1 rounded-full bg-border" aria-hidden="true" />
            )}
            <span>{subtitle}</span>
          </p>
        </div>
        {canCreate && (
          <Link
            to="/profiles/new"
            className="inline-flex min-h-[52px] shrink-0 items-center justify-center gap-2.5 rounded-2xl bg-accent px-6 text-button-primary font-semibold text-on-accent shadow-sm transition-all duration-200 hover:bg-accent-hover active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-focus"
          >
            <img
              src="/images/profiles/profile-add.svg"
              alt=""
              width={22}
              height={22}
              aria-hidden="true"
              className="shrink-0"
            />
            Thêm hồ sơ
          </Link>
        )}
      </div>
    </section>
  );
}
