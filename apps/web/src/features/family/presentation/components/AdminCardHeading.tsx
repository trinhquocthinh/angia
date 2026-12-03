import type { ReactNode } from 'react';

// Tiêu đề chung của các thẻ quản trị: icon 3D bên trái, tên thẻ Newsreader và phần phụ bên phải.
export function AdminCardHeading({
  id,
  icon,
  title,
  aside,
}: {
  id?: string;
  icon: ReactNode;
  title: string;
  aside?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex min-w-0 items-center gap-3">
        <span className="flex shrink-0 items-center justify-center" aria-hidden="true">
          {icon}
        </span>
        <h2 id={id} className="auth-heading m-0 text-heading-2 font-semibold text-accent">
          {title}
        </h2>
      </div>
      {aside}
    </div>
  );
}
