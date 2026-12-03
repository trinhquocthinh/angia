import type { AdminTabKey } from '../../application/parseAdminTab';
import type { useAdminStats } from '../../application/useAdminStats';
import type { useAdminAuditEvents } from '../../application/useAdminAuditEvents';
import type { useRegistrationSwitch } from '../../application/useRegistrationSwitch';
import type { useFoundingInvitations } from '../../application/useFoundingInvitations';
import type { useAdminScanQuota } from '@src/features/scanQuota/application/useAdminScanQuota';
import type { useAiBilling } from '@src/features/aiBilling/application/useAiBilling';
import type { useAiRouting } from '@src/features/aiRouting/application/useAiRouting';
import type { useAdminWorkspace } from '../../application/useAdminWorkspace';
import type { useAiBudget } from '../../application/useAiBudget';
import { AdminAuditCard } from './AdminAuditCard';
import { AdminFamiliesTab } from './AdminFamiliesTab';
import { AdminLoadError } from './AdminLoadError';
import { AdminLoading } from './AdminLoading';
import { AdminOverviewTab } from './AdminOverviewTab';
import { AdminStatsCard } from './AdminStatsCard';

type AdminDataContentProps = {
  activeTab: AdminTabKey;
  reporting: { stats: ReturnType<typeof useAdminStats>; audit: ReturnType<typeof useAdminAuditEvents> };
  registrationSwitch: ReturnType<typeof useRegistrationSwitch>;
  foundingInvitations: ReturnType<typeof useFoundingInvitations>;
  workspace: ReturnType<typeof useAdminWorkspace>;
  aiBudget: ReturnType<typeof useAiBudget>;
  aiRouting: ReturnType<typeof useAiRouting>;
  aiBilling: ReturnType<typeof useAiBilling>;
  scanQuota: ReturnType<typeof useAdminScanQuota>;
  currentAccountId: string;
  csrfToken: string;
  accountQuery: string;
  onAccountQuery: (query: string) => void;
  currentFamilyId: string | null;
};

export function AdminDataContent(props: AdminDataContentProps) {
  const { activeTab, workspace, aiBudget, aiRouting, aiBilling, scanQuota, currentAccountId, csrfToken } =
    props;
  const { families, accounts } = workspace;
  const error = families.error ?? accounts.error;
  if (error) return <AdminLoadError error={error} families={families} accounts={accounts} />;
  if (!families.isSuccess || !accounts.isSuccess) return <AdminLoading />;
  const updatedByName =
    accounts.data.find((account) => account.id === aiRouting.config.data?.updatedBy)?.displayName ?? null;
  if (activeTab === 'families') {
    return (
      <AdminFamiliesTab
        registrationSwitch={props.registrationSwitch}
        foundingInvitations={props.foundingInvitations}
        accounts={accounts.data}
        families={families.data}
        accountQuery={props.accountQuery}
        onAccountQuery={props.onAccountQuery}
        currentFamilyId={props.currentFamilyId}
        csrfToken={csrfToken}
      />
    );
  }
  if (activeTab === 'stats') return <AdminStatsCard state={props.reporting.stats} />;
  if (activeTab === 'audit') return <AdminAuditCard key={currentAccountId} state={props.reporting.audit} />;
  return (
    <AdminOverviewTab
      aiBudget={aiBudget}
      aiBilling={aiBilling}
      aiRouting={aiRouting}
      scanQuota={scanQuota}
      updatedByName={updatedByName}
      currentAccountId={currentAccountId}
    />
  );
}
