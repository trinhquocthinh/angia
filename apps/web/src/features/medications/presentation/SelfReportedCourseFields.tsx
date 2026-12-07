import type { UseFormReturn } from 'react-hook-form';
import type { SelfReportedCourseFormValues } from '../application/selfReportedCourseForm';
const fields = [
  { name: 'name', label: 'Tên thuốc *', placeholder: 'Ví dụ: Canxi', type: 'text' },
  { name: 'strength', label: 'Hàm lượng', placeholder: 'Ví dụ: 500mg', type: 'text' },
  { name: 'quantityPerDose', label: 'Số lượng mỗi lần *', placeholder: 'Ví dụ: 1 hoặc 0,5', type: 'text' },
  { name: 'doseUnit', label: 'Đơn vị dùng *', placeholder: 'Ví dụ: viên hoặc ml', type: 'text' },
  { name: 'startDate', label: 'Ngày bắt đầu *', placeholder: '', type: 'date' },
] as const;
export function SelfReportedCourseFields({ form }: { form: UseFormReturn<SelfReportedCourseFormValues> }) {
  return (
    <div className="grid w-full min-w-0 max-w-full grid-cols-1 gap-4 sm:grid-cols-2">
      {fields.map(({ name, label, placeholder, type }) => {
        const message = form.formState.errors[name]?.message;
        return (
          <div key={name} className={`min-w-0 max-w-full ${name === 'name' ? 'sm:col-span-2' : ''}`.trim()}>
            <label
              htmlFor={`supplement-${name}`}
              className="mb-2 block text-caption font-bold tracking-wider text-text-secondary uppercase"
            >
              {label}
            </label>
            <input
              id={`supplement-${name}`}
              {...form.register(name)}
              type={type}
              placeholder={placeholder}
              inputMode={name === 'quantityPerDose' ? 'decimal' : undefined}
              aria-invalid={Boolean(message) || undefined}
              aria-describedby={message ? `supplement-${name}-error` : undefined}
              className="box-border h-12 w-full min-w-0 max-w-full rounded-2xl border border-border bg-bg px-3.5 text-body text-text-primary placeholder:text-text-secondary focus:border-accent/45 focus:bg-surface focus:outline-none focus-visible:ring-2 focus-visible:ring-focus/20 aria-invalid:border-danger/45"
            />
            {message && (
              <p id={`supplement-${name}-error`} className="mt-1 text-body text-danger">
                {message}
              </p>
            )}
          </div>
        );
      })}
    </div>
  );
}
