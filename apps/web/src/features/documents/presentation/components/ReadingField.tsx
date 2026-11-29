import type { InputHTMLAttributes, ReactNode } from 'react';
import { DocumentIcon, type DocumentIconName } from './DocumentIcon';

type ReadingFieldProps = InputHTMLAttributes<HTMLInputElement> & {
  id: string;
  label: string;
  unit?: string;
  error?: string | undefined;
  flagged?: boolean;
  hint?: ReactNode;
  // Ô chữ (nơi khám, chẩn đoán, cách dùng) dùng cỡ chữ thường thay cho con số lớn.
  compact?: boolean;
  // Tên thuốc: chữ serif đậm để dễ đọc lướt và đối chiếu với ảnh.
  emphasis?: boolean;
  icon?: DocumentIconName;
};

// Khung ô (nền, viền lỗi/focus) bọc cả ô nhập và đơn vị: đơn vị nằm cạnh, không chồng lên chữ số.
const boxClass =
  'flex min-h-12 items-center gap-2 rounded-xl bg-accent-soft px-3 transition-colors duration-200 has-[input:focus-visible]:bg-surface has-[input:focus-visible]:outline-2 motion-reduce:transition-none sm:px-4 has-[input:focus-visible]:outline-offset-2 has-[input:focus-visible]:outline-focus has-[input[aria-invalid=true]]:outline-2 has-[input[aria-invalid=true]]:outline-danger';
const inputClass =
  'min-h-12 min-w-0 flex-1 bg-transparent text-text-primary outline-none read-only:opacity-50';

const CLAY_FIELD_ICONS: Partial<Record<DocumentIconName, string>> = {
  hospital: '/images/documents/doc-clinic.svg',
  stethoscope: '/images/documents/doc-stethoscope.svg',
};

const textClass = (compact: boolean, emphasis: boolean) =>
  emphasis
    ? "font-['Newsreader',Georgia,serif] text-button-primary font-semibold text-accent"
    : compact
      ? 'text-body'
      : 'text-body font-semibold tabular-nums';

// Ô số đo: con số lớn (Design §3), đơn vị nhỏ màu phụ; lỗi hiển thị ngay dưới ô (SPEC-010).
export function ReadingField({
  id,
  label,
  unit,
  error,
  flagged = false,
  hint,
  compact = false,
  emphasis = false,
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
          className={`${inputClass} ${textClass(compact, emphasis)}`}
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
