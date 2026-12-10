type Props = {
  value: string;
  min: string;
  max: string;
  disabled: boolean;
  hint?: string | undefined;
  onChange: (value: string) => void;
};

// Ngày bắt đầu đợt mới: mặc định hôm nay hoặc sau ngày kê, trong khoảng (ngày kê, hôm nay + 30] (SPEC-029).
export function ReuseStartDateField({ value, min, max, disabled, hint, onChange }: Props) {
  return (
    <label htmlFor="reuse-start-date" className="flex flex-col gap-1 text-caption font-medium">
      Ngày bắt đầu
      <input
        id="reuse-start-date"
        type="date"
        required
        disabled={disabled}
        min={min}
        max={max}
        value={value}
        aria-describedby={hint ? 'reuse-start-date-hint' : undefined}
        onChange={(event) => onChange(event.target.value)}
        className="min-h-11 w-full min-w-0 rounded-xl border border-border px-3"
      />
      {hint && (
        <p id="reuse-start-date-hint" className="text-caption font-normal text-text-secondary">
          {hint}
        </p>
      )}
    </label>
  );
}
