type Props = {
  displayName: string;
  birthYear: string;
  age: number | null;
  showMetricsStep: boolean;
  errors: { displayName?: string; birthYear?: string };
  onDisplayNameChange: (value: string) => void;
  onBirthYearChange: (value: string) => void;
};

const inputClass = (hasError: boolean, filled: boolean) =>
  `block min-h-[50px] w-full rounded-[14px] border-[1.5px] px-4 text-body text-text-primary tabular-nums focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-focus ${
    hasError ? 'border-danger/45 bg-surface' : filled ? 'border-border bg-surface' : 'border-border bg-bg'
  }`;

function BirthYearField({
  value,
  age,
  error,
  onChange,
}: {
  value: string;
  age: number | null;
  error?: string | undefined;
  onChange: (next: string) => void;
}) {
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-baseline justify-between gap-2">
        <label htmlFor="profile-year" className="text-body font-semibold text-text-primary">
          Năm sinh{' '}
          <span aria-hidden="true" className="text-danger">
            *
          </span>
        </label>
        {age !== null && (
          <span className="rounded-full bg-accent-fixed px-2.5 py-0.5 text-caption font-bold text-accent tabular-nums">
            {age} tuổi
          </span>
        )}
      </div>
      <input
        id="profile-year"
        name="birthYear"
        required
        type="text"
        inputMode="numeric"
        value={value}
        onChange={(event) => onChange(event.currentTarget.value)}
        className={inputClass(Boolean(error), Boolean(value))}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? 'year-error' : undefined}
        placeholder="Ví dụ: 1959"
      />
      {error && (
        <p id="year-error" role="alert" className="text-caption text-danger">
          {error}
        </p>
      )}
    </div>
  );
}

// Tên thân mật và Năm sinh cùng một hàng ở desktop (theo Form C), xếp dọc trên mobile 375px.
export function ProfileIdentityFields({
  displayName,
  birthYear,
  age,
  showMetricsStep,
  errors,
  onDisplayNameChange,
  onBirthYearChange,
}: Props) {
  return (
    <div className="space-y-2">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-[1.65fr_1fr] sm:gap-3.5">
        <div className="flex flex-col gap-2">
          <label htmlFor="profile-name" className="text-body font-semibold text-text-primary">
            Tên thân mật{' '}
            <span aria-hidden="true" className="text-danger">
              *
            </span>
          </label>
          <input
            id="profile-name"
            name="displayName"
            maxLength={60}
            required
            autoComplete="off"
            value={displayName}
            onChange={(event) => onDisplayNameChange(event.currentTarget.value)}
            className={inputClass(Boolean(errors.displayName), Boolean(displayName))}
            aria-invalid={Boolean(errors.displayName)}
            aria-describedby={errors.displayName ? 'name-error' : undefined}
            placeholder="Ví dụ: Mẹ, Ba, Bé An"
          />
          {errors.displayName && (
            <p id="name-error" role="alert" className="text-caption text-danger">
              {errors.displayName}
            </p>
          )}
        </div>
        <BirthYearField value={birthYear} age={age} error={errors.birthYear} onChange={onBirthYearChange} />
      </div>
      {showMetricsStep && (
        <p className="text-caption text-text-secondary">
          Thành viên từ 60 tuổi sẽ có thêm mục ghi Huyết áp và Đường huyết ở Bước 2.
        </p>
      )}
    </div>
  );
}
