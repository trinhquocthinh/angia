import { createFileRoute, Navigate } from '@tanstack/react-router';
import { useCurrentSession } from '@src/features/auth/application/useCurrentSession';
import { fetchCurrentSession } from '@src/features/auth/infrastructure/fetchCurrentSession';
import { TodayPage } from '@src/features/today/presentation/TodayPage';

export const Route = createFileRoute('/')({
  validateSearch: (search: Record<string, unknown>): { view?: 'profiles'; tour?: 1 } => ({
    ...(search['view'] === 'profiles' ? { view: 'profiles' as const } : {}),
    ...(search['tour'] === '1' || search['tour'] === 1 ? { tour: 1 as const } : {}),
  }),
  component: function IndexRoute() {
    const { view, tour } = Route.useSearch();
    const session = useCurrentSession(fetchCurrentSession);
    if (view === 'profiles') {
      return <Navigate to="/profiles" search={tour ? { tour } : {}} replace />;
    }
    if (session.data?.role === 'member') {
      return <Navigate to="/me/week" search={tour ? { tour } : {}} replace />;
    }
    return <TodayPage />;
  },
});
