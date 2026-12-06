import { Link } from '@tanstack/react-router';
import type { ReactNode } from 'react';
import { NotificationLink } from '@src/shared/ui/NotificationLink';
import { SeasonalLogoHat } from '@src/shared/seasonal/SeasonalLogoHat';
import { AdminIcon } from '@src/features/family/presentation/components/AdminIcon';

// Header di động (< lg): có `title` thì hiện nút quay lại + tên trang, không thì hiện thương hiệu.
type Props = {
  title?: string | undefined;
  hasFamily: boolean;
  account: ReactNode;
};
export function MobileTopbar({ title, hasFamily, account }: Props) {
  return (
    <header className="sticky top-0 z-40 border-b border-border/35 bg-bg/88 pt-[env(safe-area-inset-top)] backdrop-blur-xl lg:hidden">
      <div className="flex h-14 items-center justify-between gap-2 px-3.5">
        <div className="flex min-w-0 items-center gap-2">
          {title && (
            <Link
              to="/"
              aria-label="Về AN GEN"
              className="-ml-1.5 flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-text-secondary hover:text-text-primary focus-visible:outline-2 focus-visible:outline-focus"
            >
              <AdminIcon name="arrow_back" size={22} />
            </Link>
          )}
          {!title && (
            <a
              href="/"
              className="relative inline-flex h-11 w-11 shrink-0 items-center justify-center"
              aria-label="ANGEN"
            >
              <img src="/logo.webp" alt="" className="h-8 w-8 rounded-lg object-contain" />
              <SeasonalLogoHat className="-right-[4%] -top-[6%] w-[46%]" />
            </a>
          )}
          {title ? (
            <p className="truncate font-['Newsreader',Georgia,serif] text-button-primary font-semibold tracking-tight text-accent">
              {title}
            </p>
          ) : (
            <div className="flex min-w-0 flex-col">
              <span className="truncate font-['Newsreader',Georgia,serif] text-body font-bold tracking-tight text-accent">
                ANGEN
              </span>
              <span className="elder-hide hidden truncate text-caption font-medium tracking-[0.02em] text-text-secondary sm:block">
                Sổ tay sức khỏe gia đình
              </span>
            </div>
          )}
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {hasFamily && !title && <NotificationLink />}
          {account}
        </div>
      </div>
    </header>
  );
}
