import { createFileRoute, lazyRouteComponent } from '@tanstack/react-router';

type AccountSearch = {
  profileId?: string;
};

export const Route = createFileRoute('/account/')({
  validateSearch: (search: Record<string, unknown>): AccountSearch => ({
    ...(typeof search.profileId === 'string' && search.profileId.length > 0
      ? { profileId: search.profileId }
      : {}),
  }),
  component: lazyRouteComponent(
    () => import('@src/features/account/presentation/settings/AccountSettingsPage'),
    'AccountSettingsPage',
  ),
});
