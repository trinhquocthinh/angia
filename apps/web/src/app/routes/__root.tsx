import { createRootRoute, Outlet } from '@tanstack/react-router';
import { SessionBoundary } from '@src/features/auth/presentation/SessionBoundary';
import { Snowfall } from '@src/shared/seasonal/Snowfall';

export const Route = createRootRoute({
  component: () => (
    <main className="min-h-dvh">
      <Snowfall />
      <SessionBoundary>
        <Outlet />
      </SessionBoundary>
    </main>
  ),
});
