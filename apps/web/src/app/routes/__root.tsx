import { lazy, Suspense } from 'react';
import { createRootRoute, Outlet } from '@tanstack/react-router';
import { SessionBoundary } from '@src/features/auth/presentation/SessionBoundary';

// Tuyết trang trí tải sau để không tính vào gói JS ban đầu (NFR-1, ngân sách 200 KB).
const Snowfall = lazy(() =>
  import('@src/shared/seasonal/Snowfall').then((module) => ({ default: module.Snowfall })),
);

export const Route = createRootRoute({
  component: () => (
    <main className="min-h-dvh">
      <Suspense fallback={null}>
        <Snowfall />
      </Suspense>
      <SessionBoundary>
        <Outlet />
      </SessionBoundary>
    </main>
  ),
});
