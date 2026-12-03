import { createFileRoute } from '@tanstack/react-router';
import { parseAdminTab, type AdminTabKey } from '@src/features/family/application/parseAdminTab';
import { AdminPage } from '@src/features/family/presentation/AdminPage';

export const Route = createFileRoute('/admin')({
  validateSearch: (search: Record<string, unknown>): { tab?: AdminTabKey } => {
    const tab = parseAdminTab(search['tab']);
    return tab ? { tab } : {};
  },
  component: function AdminRoute() {
    return <AdminPage tab={Route.useSearch().tab} />;
  },
});
