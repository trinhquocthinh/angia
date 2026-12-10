import { createFileRoute } from '@tanstack/react-router';
import type { DocumentType } from '@src/features/documents/application/ports';
import { UploadPage } from '@src/features/documents/presentation/UploadPage';

type UploadSearch = {
  profileId?: string;
  type?: DocumentType;
};

const VALID_TYPES = new Set<DocumentType>(['prescription', 'lab_result', 'device_reading']);

function parseUploadSearch(search: Record<string, unknown>): UploadSearch {
  const result: UploadSearch = {};
  const rawProfile = typeof search['profileId'] === 'string' ? search['profileId'].trim() : '';
  if (rawProfile) result.profileId = rawProfile;
  const rawType = search['type'];
  if (typeof rawType === 'string' && VALID_TYPES.has(rawType as DocumentType)) {
    result.type = rawType as DocumentType;
  }
  return result;
}

export const Route = createFileRoute('/upload')({
  validateSearch: parseUploadSearch,
  component: function UploadRoute() {
    const { profileId, type } = Route.useSearch();
    return (
      <UploadPage key={`${profileId ?? ''}:${type ?? ''}`} initialProfileId={profileId} initialType={type} />
    );
  },
});
