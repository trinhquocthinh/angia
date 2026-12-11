export type SummaryViewMode = 'mobile' | 'a4';

const MODE_OPTIONS = [
  { value: 'mobile', label: 'Đọc trên điện thoại' },
  { value: 'a4', label: 'Bản in A4' },
] as const;

export function defaultSummaryViewMode(): SummaryViewMode {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return 'a4';
  return window.matchMedia('(max-width: 767px)').matches ? 'mobile' : 'a4';
}

// Chuyển nhanh giữa thẻ đọc dọc trên điện thoại và bản xem trước khổ A4 (Design §6, Stitch b04d1690).
export function SummaryModeToggle({
  value,
  onChange,
}: {
  value: SummaryViewMode;
  onChange: (mode: SummaryViewMode) => void;
}) {
  return (
    <div
      role="group"
      aria-label="Chế độ xem tóm tắt"
      className="grid w-full min-w-0 grid-cols-2 gap-1 rounded-[18px] border border-border bg-surface-container-high/85 p-1.5 md:inline-grid md:w-auto"
    >
      {MODE_OPTIONS.map((option) => {
        const active = value === option.value;
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(option.value)}
            className={`inline-flex min-h-btn min-w-0 cursor-pointer items-center justify-center rounded-[13px] px-3 py-1.5 text-center text-caption leading-snug font-semibold break-words transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus sm:px-4 ${
              active
                ? 'bg-accent text-on-accent shadow-stitch-sm'
                : 'text-text-secondary hover:text-text-primary'
            }`}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
