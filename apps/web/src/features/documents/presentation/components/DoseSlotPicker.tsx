import { Controller, type Control } from 'react-hook-form';
import { AS_NEEDED, DOSE_SLOTS, toggleDoseSlot } from '../../application/doseSlots';
import type { PrescriptionFormValues } from '../../application/prescriptionForm';
import { ChoiceChip } from './ChoiceChip';
import { DocumentIcon } from './DocumentIcon';

type DoseSlotPickerProps = {
  control: Control<PrescriptionFormValues>;
  index: number;
  error?: string | undefined;
  // Gọi sau khi đổi buổi — nơi dùng kiểm lại ô phụ thuộc (liều mỗi lần với "Khi cần").
  onChanged?: () => void;
};

// 4 chip buổi Sáng/Trưa/Chiều/Tối và chip "Khi cần" loại trừ; chỉ người duyệt bật/tắt, không tự suy (BR-025).
export function DoseSlotPicker({ control, index, error, onChanged }: DoseSlotPickerProps) {
  const errorId = `items-${index}-slots-error`;
  return (
    <Controller
      control={control}
      name={`items.${index}.slots`}
      render={({ field }) => (
        <fieldset
          aria-invalid={Boolean(error) || undefined}
          aria-describedby={error ? errorId : undefined}
          className="flex flex-col gap-2"
        >
          <legend className="mb-2 text-caption font-medium text-text-secondary">Buổi dùng *</legend>
          <div
            ref={field.ref}
            tabIndex={-1}
            className="grid grid-cols-2 gap-2 outline-none @sm:grid-cols-4 @sm:gap-1.5 @md:grid-cols-5"
          >
            {[...DOSE_SLOTS, AS_NEEDED].map((slot) => (
              <div
                key={slot.value}
                className={slot.value === AS_NEEDED.value ? 'col-span-2 @sm:col-span-4 @md:col-span-1' : ''}
              >
                <div className="grid h-full">
                  <ChoiceChip
                    segment
                    selected={field.value.includes(slot.value)}
                    onClick={() => {
                      field.onChange(toggleDoseSlot(field.value, slot.value));
                      onChanged?.();
                    }}
                  >
                    {field.value.includes(slot.value) && (
                      <span className="angia-modal-pop shrink-0">
                        <DocumentIcon name="check" size={14} />
                      </span>
                    )}
                    {slot.label}
                  </ChoiceChip>
                </div>
              </div>
            ))}
          </div>
          {error && (
            <p id={errorId} className="text-body text-danger">
              {error}
            </p>
          )}
        </fieldset>
      )}
    />
  );
}
