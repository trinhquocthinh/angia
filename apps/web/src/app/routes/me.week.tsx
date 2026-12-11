import { createFileRoute } from '@tanstack/react-router';
import { TodayPage } from '@src/features/today/presentation/TodayPage';

export const Route = createFileRoute('/me/week')({
  validateSearch: (search: Record<string, unknown>): { tour?: 1 } => ({
    ...(search['tour'] === '1' || search['tour'] === 1 ? { tour: 1 as const } : {}),
  }),
  component: TodayPage,
});
