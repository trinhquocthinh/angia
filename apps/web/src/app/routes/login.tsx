import { createFileRoute } from '@tanstack/react-router';
import { LoginPage } from '@src/features/account/presentation/LoginPage';

export const Route = createFileRoute('/login')({
  validateSearch: (search: Record<string, unknown>): { error?: 'auth' | 'locked' } =>
    search['error'] === 'auth' || search['error'] === 'locked' ? { error: search['error'] } : {},
  component: LoginRoute,
});

function LoginRoute() {
  const { error } = Route.useSearch();
  return <LoginPage authError={error} />;
}
