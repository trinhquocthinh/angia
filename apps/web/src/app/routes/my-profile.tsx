import { createFileRoute, Navigate } from '@tanstack/react-router';
import {
  parseSelfSection,
  selfSectionPath,
  type SelfSectionKey,
} from '@src/features/selfProfile/application/selfSections';

export const Route = createFileRoute('/my-profile')({
  validateSearch: (search: Record<string, unknown>): { section?: SelfSectionKey } => {
    const section = parseSelfSection(search['section']);
    return section ? { section } : {};
  },
  component: function MyProfileRedirectRoute() {
    const { section } = Route.useSearch();
    return <Navigate to={selfSectionPath(section)} replace />;
  },
});
