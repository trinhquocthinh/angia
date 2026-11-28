import { Link } from '@tanstack/react-router';

export function AddProfileTile() {
  return (
    <Link
      to="/profiles/new"
      className="profile-add-tile group flex min-h-60 flex-col items-center justify-center gap-3 p-6 text-center active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-focus"
    >
      <span className="profile-porcelain-tile" aria-hidden="true">
        <img src="/images/profiles/profile-add.svg" alt="" width={28} height={28} />
      </span>
      <span className="auth-heading text-heading-2 font-semibold text-accent">Thêm hồ sơ mới</span>
      <span className="text-caption text-text-secondary">Thêm người thân vào sổ sức khỏe gia đình</span>
    </Link>
  );
}
