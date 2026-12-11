import { createFileRoute } from '@tanstack/react-router';
import { HomePage } from '@src/features/profiles/presentation/HomePage';

export const Route = createFileRoute('/profiles/')({
  validateSearch: (search: Record<string, unknown>): { tour?: 1 } => ({
    ...(search['tour'] === '1' || search['tour'] === 1 ? { tour: 1 as const } : {}),
  }),
  component: HomePage,
});
