import { createFileRoute } from '@tanstack/react-router';
import { HomePage } from '@src/features/profiles/presentation/HomePage';
import { TodayPage } from '@src/features/today/presentation/TodayPage';

export const Route = createFileRoute('/')({
  validateSearch: (search: Record<string, unknown>): { view?: 'profiles'; tour?: '1' } => ({
    ...(search['view'] === 'profiles' ? { view: 'profiles' as const } : {}),
    ...(search['tour'] === '1' || search['tour'] === 1 ? { tour: '1' as const } : {}),
  }),
  component: function IndexRoute() {
    return Route.useSearch().view === 'profiles' ? <HomePage /> : <TodayPage />;
  },
});
