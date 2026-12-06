import { createFileRoute } from '@tanstack/react-router';
import { ManualRecordPage } from '@src/features/documents/presentation/ManualRecordPage';
export const Route = createFileRoute('/profiles/$profileId_/manual')({
  validateSearch: (search: Record<string, unknown>): { type?: 'prescription' } =>
    search['type'] === 'prescription' ? { type: 'prescription' } : {},
  component: function ManualRecordRoute() {
    const { profileId } = Route.useParams();
    const { type } = Route.useSearch();
    return (
      <ManualRecordPage key={`${profileId}:${type ?? 'choose'}`} profileId={profileId} initialType={type} />
    );
  },
});
