import type { FieldErrors, UseFormRegister } from 'react-hook-form';
import type { ReadingFormValues } from '../../application/readingForm';
import { ReadingField } from './ReadingField';

type Props = {
  register: UseFormRegister<ReadingFormValues>;
  errors: FieldErrors<ReadingFormValues>;
  flagged: string[];
  defaultUnit?: ReadingFormValues['glucoseUnit'];
  rememberedUnitHint?: boolean;
};

// BR-020: đường huyết kèm đơn vị gốc trên máy, không quy đổi khi lưu.
export function GlucoseValueFields({
  register,
  errors,
  flagged,
  defaultUnit = '',
  rememberedUnitHint = false,
}: Props) {
  const describedBy =
    [errors.glucoseUnit ? 'glucoseUnit-error' : '', rememberedUnitHint ? 'glucoseUnit-hint' : '']
      .filter(Boolean)
      .join(' ') || undefined;
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <ReadingField
        id="glucoseValue"
        label="Đường huyết"
        inputMode="decimal"
        autoComplete="off"
        error={errors.glucoseValue?.message}
        flagged={flagged.includes('glucoseValue')}
        {...register('glucoseValue')}
      />
      <div className="flex flex-col gap-1.5">
        <label htmlFor="glucoseUnit" className="text-caption font-medium text-text-secondary">
          Đơn vị trên máy
        </label>
        <select
          id="glucoseUnit"
          defaultValue={defaultUnit}
          aria-invalid={Boolean(errors.glucoseUnit) || undefined}
          aria-describedby={describedBy}
          className="min-h-12 rounded-xl bg-accent-soft px-4 text-body text-text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus aria-invalid:outline-2 aria-invalid:outline-danger"
          {...register('glucoseUnit')}
        >
          <option value="">Chọn đơn vị</option>
          <option value="mmol/L">mmol/L</option>
          <option value="mg/dL">mg/dL</option>
        </select>
        {rememberedUnitHint && (
          <p id="glucoseUnit-hint" className="text-caption text-text-secondary">
            Đơn vị đã nhớ từ lần nhập trước; vui lòng kiểm tra lại theo máy đo.
          </p>
        )}
        {errors.glucoseUnit && (
          <p id="glucoseUnit-error" className="text-body text-danger">
            {errors.glucoseUnit.message}
          </p>
        )}
      </div>
    </div>
  );
}
