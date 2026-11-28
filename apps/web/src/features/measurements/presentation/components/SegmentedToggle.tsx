import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { indicatorStyle } from '@src/shared/ui/indicatorStyle';

type SegmentedToggleProps<T extends string | number> = {
  label: string;
  value: T;
  options: readonly { value: T; label: string; icon?: ReactNode }[];
  onChange: (value: T) => void;
};

// Nhóm nút chọn một theo chuẩn 3D Bento v2.0 (Stitch c5e09b60 / d782695b): full-width cân đối trên mobile, pill gọn trên desktop.
export function SegmentedToggle<T extends string | number>({
  label,
  value,
  options,
  onChange,
}: SegmentedToggleProps<T>) {
  const groupRef = useRef<HTMLDivElement>(null);
  const measured = useRef(false);
  const [style, setStyle] = useState(() => indicatorStyle(null, false));

  useLayoutEffect(() => {
    const group = groupRef.current;
    if (!group) return;
    const measure = () => {
      const pressed = group.querySelector<HTMLElement>('[aria-pressed="true"]');
      setStyle(indicatorStyle(pressed, measured.current));
      measured.current = pressed !== null;
    };
    measure();
    const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(measure) : null;
    observer?.observe(group);
    return () => observer?.disconnect();
  }, [value]);

  return (
    <div
      ref={groupRef}
      role="group"
      aria-label={label}
      className="relative grid w-full min-w-0 max-w-full auto-cols-fr grid-flow-col overflow-hidden rounded-[18px] border border-border/35 bg-surface-container-high/85 p-1.5 md:inline-flex md:w-auto"
    >
      <span
        aria-hidden="true"
        className="angia-slide-indicator pointer-events-none absolute inset-y-1.5 left-0 rounded-[13px] bg-surface shadow-[0_3px_10px_color-mix(in_srgb,var(--color-household-shadow)_9%,transparent)] ring-1 ring-accent/12"
        style={style}
      />
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={value === option.value}
          onClick={() => onChange(option.value)}
          className="relative flex min-h-btn min-w-0 items-center justify-center gap-1.5 rounded-[13px] px-2.5 text-center text-caption font-semibold text-text-secondary transition-colors hover:text-text-primary aria-pressed:font-bold aria-pressed:text-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus sm:px-4 sm:text-button-secondary md:px-5 md:whitespace-nowrap"
        >
          {option.icon}
          <span className="truncate">{option.label}</span>
        </button>
      ))}
    </div>
  );
}
