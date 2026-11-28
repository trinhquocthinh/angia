import { TIMELINE_FILTERS, type TimelineFilter } from '../application/groupTimelineByDay';

type Props = {
  value: TimelineFilter;
  counts: Record<TimelineFilter, number>;
  onChange: (filter: TimelineFilter) => void;
};

export function TimelineFilterBar({ value, counts, onChange }: Props) {
  const available = TIMELINE_FILTERS.filter((item) => item.id === 'all' || counts[item.id] > 0);
  if (available.length <= 2) return null;
  return (
    <div
      role="group"
      aria-label="Lọc loại sự kiện"
      className="flex min-w-0 max-w-full flex-wrap items-center gap-2"
    >
      {available.map((item) => {
        const active = value === item.id;
        return (
          <button
            key={item.id}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(item.id)}
            className={`inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-full border px-3.5 text-caption font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus ${
              active
                ? 'border-accent bg-accent text-on-accent shadow-stitch-sm'
                : 'border-border/45 bg-surface text-text-secondary hover:border-accent/40 hover:text-accent'
            }`}
          >
            <span>{item.label}</span>
            <span
              className={`rounded-full px-1.5 py-0.5 text-[0.7rem] leading-none tabular-nums ${
                active ? 'bg-on-accent/20 text-on-accent' : 'bg-surface-container text-text-secondary'
              }`}
            >
              {counts[item.id]}
            </span>
          </button>
        );
      })}
    </div>
  );
}
