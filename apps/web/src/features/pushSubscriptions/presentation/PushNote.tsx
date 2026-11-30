import type { ReactNode } from 'react';
import { PushClayIcon, type PushClayIconName } from './PushClayIcon';

export function PushNote({
  icon,
  title,
  className = '',
  children,
}: {
  icon: PushClayIconName;
  title: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section className={`flex items-start gap-3.5 p-4 lg:gap-4 lg:p-5 ${className}`}>
      <span className="push-clay-tile" aria-hidden="true">
        <PushClayIcon name={icon} size={24} />
      </span>
      <div className="min-w-0 flex-1">
        <h2 className="mb-1 text-body font-semibold text-text-primary">{title}</h2>
        <div className="text-caption text-text-secondary">{children}</div>
      </div>
    </section>
  );
}
