import type { ReactNode } from 'react';

export function ProfileTabsMore({
  label,
  active,
  children,
}: {
  label: string;
  active: boolean;
  children: ReactNode;
}) {
  return (
    <details
      className="profile-tabs-more"
      onKeyDown={(event) => {
        if (event.key !== 'Escape') return;
        event.preventDefault();
        event.currentTarget.open = false;
        event.currentTarget.querySelector('summary')?.focus();
      }}
      onClick={(event) => {
        if ((event.target as Element).closest('a')) {
          event.currentTarget.open = false;
          event.currentTarget.querySelector('summary')?.focus();
        }
      }}
    >
      <summary className="profile-tab-pill" data-active={active}>
        {label}
      </summary>
      <div className="profile-tabs-more-menu">{children}</div>
    </details>
  );
}
