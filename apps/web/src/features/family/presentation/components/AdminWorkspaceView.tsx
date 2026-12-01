import type { useAdminStats } from '../../application/useAdminStats';
import type { useAdminAuditEvents } from '../../application/useAdminAuditEvents';
import type { useRegistrationSwitch } from '../../application/useRegistrationSwitch';
import type { useFoundingInvitations } from '../../application/useFoundingInvitations';
import type { useAdminScanQuota } from '@src/features/scanQuota/application/useAdminScanQuota';
import type { useAiBilling } from '@src/features/aiBilling/application/useAiBilling';
import type { useAiRouting } from '@src/features/aiRouting/application/useAiRouting';
import { useState } from 'react';
import type { AdminTabKey } from '../../application/parseAdminTab';
import type { useAdminWorkspace } from '../../application/useAdminWorkspace';
import type { useAiBudget } from '../../application/useAiBudget';
import type { AdminSession } from '../AdminSession';
import { AdminFrame, type AdminFrameShell } from './AdminFrame';
import { AdminHeading } from './AdminHeading';
import { AdminTabs } from './AdminTabs';
import { AdminDataContent } from './AdminDataContent';

type AdminWorkspaceViewProps = {
  activeTab: AdminTabKey;
  session: AdminSession;
  shell: AdminFrameShell;
  reporting: { stats: ReturnType<typeof useAdminStats>; audit: ReturnType<typeof useAdminAuditEvents> };
  registrationSwitch: ReturnType<typeof useRegistrationSwitch>;
  foundingInvitations: ReturnType<typeof useFoundingInvitations>;
  workspace: ReturnType<typeof useAdminWorkspace>;
  aiBudget: ReturnType<typeof useAiBudget>;
  aiRouting: ReturnType<typeof useAiRouting>;
  aiBilling: ReturnType<typeof useAiBilling>;
  scanQuota: ReturnType<typeof useAdminScanQuota>;
};

export function AdminWorkspaceView(props: AdminWorkspaceViewProps) {
  const { activeTab, session, shell, workspace, aiBudget, aiRouting, aiBilling, scanQuota } = props;
  const { families, accounts } = workspace;
  const [accountQuery, setAccountQuery] = useState('');
  const familiesCount = families.data?.length ?? 0;
  const accountsCount = accounts.data?.length ?? 0;
  const waitingCount = accounts.data?.filter((account) => !account.familyId).length ?? 0;
  return (
    <AdminFrame session={session} shell={shell}>
      <AdminHeading families={familiesCount} accounts={accountsCount} waiting={waitingCount} />
      <AdminTabs active={activeTab} familiesCount={familiesCount} accountsCount={accountsCount} />
      <AdminDataContent
        activeTab={activeTab}
        reporting={props.reporting}
        registrationSwitch={props.registrationSwitch}
        foundingInvitations={props.foundingInvitations}
        {...{ workspace, aiBudget, aiRouting, aiBilling, scanQuota }}
        currentAccountId={session.account.id}
        csrfToken={session.csrfToken}
        accountQuery={accountQuery}
        onAccountQuery={setAccountQuery}
        currentFamilyId={session.family?.id ?? null}
      />
    </AdminFrame>
  );
}
