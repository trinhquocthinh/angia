import type { HouseholdRequest } from './ports';
import type { HouseholdCreationValues } from './HouseholdCreationValues';
import { prepareHouseholdName } from './prepareHouseholdName';
import { prepareHouseholdBirthYear } from './prepareHouseholdBirthYear';

export function prepareHouseholdCreation(
  { name, birthYear }: HouseholdCreationValues,
  invitationToken?: string,
): HouseholdRequest | { field: keyof HouseholdCreationValues; error: string } {
  const body = prepareHouseholdName(name, invitationToken);
  if ('error' in body) return { field: 'name', error: body.error };
  const year = prepareHouseholdBirthYear(birthYear);
  if ('error' in year) return { field: 'birthYear', error: year.error };
  return { ...body, ...year };
}
