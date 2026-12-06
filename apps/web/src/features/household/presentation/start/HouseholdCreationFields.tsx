import { HouseholdBirthYearField } from './HouseholdBirthYearField';
import type { HouseholdCreationValues } from '../../application/HouseholdCreationValues';
import type { UseFormReturn } from 'react-hook-form';
import { HouseholdNameField } from './HouseholdNameField';
import { HouseholdNameSuggestions } from './HouseholdNameSuggestions';
import { HouseholdRoleNotice } from './HouseholdRoleNotice';
export function HouseholdCreationFields({
  form,
  disabled,
}: {
  form: UseFormReturn<HouseholdCreationValues>;
  disabled: boolean;
}) {
  return (
    <fieldset disabled={disabled}>
      <HouseholdNameField form={form} />
      <HouseholdNameSuggestions form={form} />
      <HouseholdBirthYearField form={form} />
      <HouseholdRoleNotice />
    </fieldset>
  );
}
