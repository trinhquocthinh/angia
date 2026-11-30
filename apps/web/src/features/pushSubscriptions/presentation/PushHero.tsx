import { Link } from '@tanstack/react-router';
import { PushClayIcon } from './PushClayIcon';
import { PushIcon } from './PushIcon';

// Đầu trang: desktop có lối về + tiêu đề lớn kèm icon 3D; di động chỉ giữ dòng "Cấu hình an tâm".
export function PushHero() {
  return (
    <>
      <div className="flex items-center justify-between gap-3">
        <Link
          to="/"
          className="hidden min-h-11 items-center gap-1.5 rounded-full border border-border/45 bg-surface px-4 text-caption font-semibold text-accent shadow-2xs transition-colors hover:bg-accent-soft focus-visible:outline-2 focus-visible:outline-focus lg:inline-flex"
        >
          <PushIcon name="back" size={16} /> Về AN GIA
        </Link>
        <span className="flex items-center gap-1.5 text-caption font-semibold tracking-wider text-accent uppercase lg:hidden">
          <span className="h-2.5 w-2.5 rounded-full bg-accent" aria-hidden="true" />
          Cấu hình an tâm
        </span>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-accent/18 bg-accent-soft px-3.5 py-1 text-caption font-semibold text-accent">
          <span className="h-2 w-2 rounded-full bg-secondary" aria-hidden="true" />
          Thiết bị hiện tại
        </span>
      </div>
      <div className="hidden items-start gap-4 lg:flex">
        <span className="push-clay-emblem mt-0.5" aria-hidden="true">
          <PushClayIcon name="push-bell-on" size={34} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="inline-flex items-center gap-2 text-caption font-semibold tracking-wider text-secondary uppercase">
            <span className="h-2 w-2 rounded-full bg-secondary" aria-hidden="true" />
            Hệ thống thông báo sức khỏe gia đình
          </p>
          <h1 className="mt-1.5 font-['Newsreader',Georgia,serif] text-heading-1 font-semibold tracking-tight text-accent">
            Thông báo trên thiết bị này
          </h1>
          <p className="mt-2 max-w-2xl text-body text-text-secondary">
            Bật nhận thông báo từ AN GIA. Màn hình khóa chỉ hiện “Đến giờ dùng thuốc”. Chi tiết được xem sau
            khi đăng nhập và kiểm tra quyền.
          </p>
        </div>
      </div>
    </>
  );
}
