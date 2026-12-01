import type { InputHTMLAttributes, ReactNode } from 'react';
import { DocumentIcon, type DocumentIconName } from './DocumentIcon';

type ReadingFieldProps = InputHTMLAttributes<HTMLInputElement> & {
  id: string;
  label: string;
  unit?: string;
  error?: string | undefined;
  flagged?: boolean;
  hint?: ReactNode;
  // Ô chữ (nơi khám, chẩn đoán, cách dùng) không cần tabular-nums; giữ đồng nhất font và cỡ chữ.
  compact?: boolean;
  icon?: DocumentIconName;
};

// Khung ô (nền, viền lỗi/focus) bọc cả ô nhập và đơn vị: đơn vị nằm cạnh, không chồng lên chữ số.
const boxClass =
  'flex min-h-12 items-center gap-2 rounded-xl bg-accent-soft px-3 transition-colors duration-200 has-[input:focus-visible]:bg-surface has-[input:focus-visible]:outline-2 motion-reduce:transition-none sm:px-4 has-[input:focus-visible]:outline-offset-2 has-[input:focus-visible]:outline-focus has-[input[aria-invalid=true]]:outline-2 has-[input[aria-invalid=true]]:outline-danger';
const inputClass =
  'min-h-12 min-w-0 flex-1 bg-transparent font-sans text-body font-medium text-text-primary outline-none read-only:opacity-50';

const CLAY_FIELD_ICONS: Partial<Record<DocumentIconName, string>> = {
  hospital: '/images/documents/doc-clinic.svg',
  stethoscope: '/images/documents/doc-stethoscope.svg',
};

const textClass = (compact: boolean) => (compact ? '' : 'tabular-nums');

// Ô nhập dữ liệu giấy tờ: đồng nhất font sans-serif và cỡ chữ body giữa mọi trường trên web lẫn di động.
export function ReadingField({
  id,
  label,
  unit,
  error,
  flagged = false,
  hint,
  compact = false,
  icon,
  ...input
}: ReadingFieldProps) {
  const describedBy = error ? `${id}-error` : hint ? `${id}-hint` : undefined;
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <label htmlFor={id} className="text-caption font-medium text-text-secondary">
        {label}
      </label>
      <div className={`${boxClass} ${flagged && !error ? 'bg-warning-soft' : ''}`}>
        {icon &&
          (CLAY_FIELD_ICONS[icon] ? (
            <img
              src={CLAY_FIELD_ICONS[icon]}
              alt=""
              width={20}
              height={20}
              loading="lazy"
              aria-hidden="true"
              className="shrink-0"
            />
          ) : (
            <span className="text-accent">
              <DocumentIcon name={icon} />
            </span>
          ))}
        <input
          id={id}
          aria-invalid={Boolean(error) || flagged || undefined}
          aria-describedby={describedBy}
          className={`${inputClass} ${textClass(compact)}`.trim()}
          {...input}
        />
        {unit && <span className="shrink-0 text-caption whitespace-nowrap text-text-secondary">{unit}</span>}
      </div>
      {error ? (
        <p id={`${id}-error`} className="text-body text-danger">
          {error}
        </p>
      ) : (
        hint && (
          <p id={`${id}-hint`} className="text-caption text-text-secondary">
            {hint}
          </p>
        )
      )}
    </div>
  );
}
