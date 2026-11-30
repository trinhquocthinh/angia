export type TourRole = 'owner' | 'co_manager' | 'member';

export interface TourRoleContext {
  family: { isOwner: boolean } | null;
  role: 'main' | 'member' | null;
}

export function resolveTourRole(context: TourRoleContext): TourRole | null {
  if (!context.family || !context.role) return null;
  if (context.role === 'member') return 'member';
  return context.family.isOwner ? 'owner' : 'co_manager';
}
