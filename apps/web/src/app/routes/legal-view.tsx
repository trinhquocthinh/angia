import { createFileRoute, lazyRouteComponent } from '@tanstack/react-router';

export const Route = createFileRoute('/legal-view')({
  validateSearch: (search: Record<string, unknown>): { file?: string; doc?: string } => ({
    ...(typeof search.file === 'string' ? { file: search.file } : {}),
    ...(typeof search.doc === 'string' ? { doc: search.doc } : {}),
  }),
  component: lazyRouteComponent(
    () => import('@src/features/account/presentation/legalReader/LegalReaderPage'),
    'LegalReaderPage',
  ),
});
