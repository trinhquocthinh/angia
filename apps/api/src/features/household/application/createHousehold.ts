import { isValidBirthYear } from '@src/features/profiles/domain/isValidBirthYear.js';
import type { CreateHouseholdInput, CreateHouseholdOutcome, HouseholdRepository } from './ports.js';

export async function createHousehold(
  repository: HouseholdRepository,
  accountId: string,
  input: CreateHouseholdInput,
): Promise<CreateHouseholdOutcome> {
  if (!isValidBirthYear(input.birthYear, new Date())) return { ok: false, code: 'ERR_VALIDATION' };
  return repository.create(accountId, input);
}
