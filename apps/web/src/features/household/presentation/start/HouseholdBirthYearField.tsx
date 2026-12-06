import type { UseFormReturn } from 'react-hook-form';
import type { HouseholdCreationValues } from '../../application/HouseholdCreationValues';
export function HouseholdBirthYearField({ form }: { form: UseFormReturn<HouseholdCreationValues> }) {
  const error = form.formState.errors.birthYear?.message;
  return (
    <div className="household-name-field">
      <div className="household-name-label">
        <label htmlFor="household-birth-year">Năm sinh của bạn</label>
      </div>
      <div className="household-name-input">
        <input
          id="household-birth-year"
          {...form.register('birthYear')}
          required
          inputMode="numeric"
          autoComplete="bday-year"
          placeholder="Ví dụ: 1985"
          maxLength={4}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? 'household-birth-year-error' : undefined}
        />
      </div>
      {error && (
        <p id="household-birth-year-error" role="alert" className="text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
