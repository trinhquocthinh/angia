import { resolveTourRole, type TourRole, type TourRoleContext } from '../domain/tourRole';

const VALID_ROLES: readonly TourRole[] = ['owner', 'co_manager', 'member'];

export function parseHelpRoleParam(value: unknown): TourRole | null {
  if (typeof value !== 'string') return null;
  return VALID_ROLES.includes(value as TourRole) ? (value as TourRole) : null;
}

export function resolveHelpRole(param: unknown, context: TourRoleContext): TourRole {
  return parseHelpRoleParam(param) ?? resolveTourRole(context) ?? 'owner';
}
