import type { ReactNode } from 'react';

type Props = {
  id: string;
  name: string;
  label: ReactNode;
  value: string;
  placeholder?: string;
  inputMode?: 'numeric' | 'decimal';
  unit?: string;
  unitHideMobile?: boolean;
  error?: string | null | undefined;
  flagged?: boolean;
  onChange: (value: string) => void;
};

// Ô nhập chỉ số kèm đơn vị và thông báo lỗi cạnh trường theo mockup Form B.
export function MetricInputBox({
  id,
  name,
  label,
  value,
  placeholder,
  inputMode = 'decimal',
  unit,
  unitHideMobile = false,
  error,
  flagged = false,
  onChange,
}: Props) {
  const boxClass = error
    ? 'profile-input-box profile-input-box-error'
    : flagged
      ? 'profile-input-box profile-input-box-warning'
      : value
        ? 'profile-input-box profile-input-box-filled'
        : 'profile-input-box';
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-caption font-semibold text-text-secondary">
        {label}
      </label>
      <div className={boxClass}>
        <input
          id={id}
          name={name}
          type="text"
          inputMode={inputMode}
          value={value}
          onChange={(event) => onChange(event.currentTarget.value)}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${id}-error` : undefined}
          placeholder={placeholder}
          className="min-w-0 flex-1 bg-transparent text-body text-text-primary tabular-nums focus:outline-none"
        />
        {unit && (
          <span
            className={`shrink-0 text-caption font-semibold text-text-secondary ${unitHideMobile ? 'max-sm:hidden' : ''}`}
          >
            {unit}
          </span>
        )}
      </div>
      {error && (
        <p id={`${id}-error`} role="alert" className="mt-1.5 text-caption text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
