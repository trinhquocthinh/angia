import { useAdminStats } from '../application/useAdminStats';
import { useAdminAuditEvents } from '../application/useAdminAuditEvents';
import { createAdminStatsRepository } from '../infrastructure/createAdminStatsRepository';
import { createAdminAuditRepository } from '../infrastructure/createAdminAuditRepository';
import { useRegistrationSwitch } from '../application/useRegistrationSwitch';
import { useFoundingInvitations } from '../application/useFoundingInvitations';
import { createRegistrationSwitchRepository } from '../infrastructure/createRegistrationSwitchRepository';
import { createFoundingInvitationRepository } from '../infrastructure/createFoundingInvitationRepository';
import { useAdminScanQuota } from '@src/features/scanQuota/application/useAdminScanQuota';
import { createScanQuotaRepository } from '@src/features/scanQuota/infrastructure/createScanQuotaRepository';
import { useAiBilling } from '@src/features/aiBilling/application/useAiBilling';
import { createAiBillingRepository } from '@src/features/aiBilling/infrastructure/createAiBillingRepository';
import { useAiRouting } from '@src/features/aiRouting/application/useAiRouting';
import { createAiRoutingRepository } from '@src/features/aiRouting/infrastructure/createAiRoutingRepository';
import { useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useCurrentSession } from '@src/features/auth/application/useCurrentSession';
import { fetchCurrentSession } from '@src/features/auth/infrastructure/fetchCurrentSession';
import { useProfilesWorkspace } from '@src/features/profiles/application/useProfilesWorkspace';
import { createProfilesRepository } from '@src/features/profiles/infrastructure/createProfilesRepository';
import { AdminRequestError } from '../application/AdminRequestError';
import { resolveAdminTab, type AdminTabKey } from '../application/parseAdminTab';
import { useAdminWorkspace } from '../application/useAdminWorkspace';
import { useAiBudget } from '../application/useAiBudget';
import { createAdminRepository } from '../infrastructure/createAdminRepository';
import { createAiBudgetRepository } from '../infrastructure/createAiBudgetRepository';
import { AdminWorkspaceView } from './components/AdminWorkspaceView';
import '@src/features/auth/presentation/auth.css';

const statsRepository = createAdminStatsRepository();
const auditRepository = createAdminAuditRepository();
const registrationRepository = createRegistrationSwitchRepository();
const foundingRepository = createFoundingInvitationRepository();
const scanQuotaRepository = createScanQuotaRepository();
const aiBillingRepository = createAiBillingRepository();
const aiRoutingRepository = createAiRoutingRepository();
const repository = createAdminRepository();
const aiBudgetRepository = createAiBudgetRepository();
const profilesRepository = createProfilesRepository();
export function AdminPage({ tab }: { tab?: AdminTabKey | undefined } = {}) {
  const session = useCurrentSession(fetchCurrentSession);
  const client = useQueryClient();
  const shell = useProfilesWorkspace(profilesRepository, session.data);
  const csrf = session.data?.account.isSystemAdmin ? session.data.csrfToken : null;
  const adminAccountId = csrf ? (session.data?.account.id ?? null) : null;
  const reporting = {
    stats: useAdminStats(statsRepository, adminAccountId),
    audit: useAdminAuditEvents(auditRepository, adminAccountId),
  };
  const registrationSwitch = useRegistrationSwitch(registrationRepository, csrf);
  const foundingInvitations = useFoundingInvitations(foundingRepository, csrf);
  const workspace = useAdminWorkspace(repository, csrf);
  const aiBudget = useAiBudget(aiBudgetRepository, csrf);
  const aiRouting = useAiRouting(aiRoutingRepository, csrf, csrf ? (session.data?.account.id ?? null) : null);
  const scanQuota = useAdminScanQuota(
    scanQuotaRepository,
    csrf,
    csrf ? (session.data?.account.id ?? null) : null,
  );
  const aiBilling = useAiBilling(aiBillingRepository, csrf ? (session.data?.account.id ?? null) : null);
  const error = workspace.families.error ?? workspace.accounts.error ?? aiBudget.budget.error;
  useEffect(() => {
    if (error instanceof AdminRequestError && (error.status === 401 || error.status === 403)) {
      void client.invalidateQueries({ queryKey: ['current-session'] });
    }
  }, [client, error]);
  if (!csrf || !session.data) return null;
  return (
    <AdminWorkspaceView
      activeTab={resolveAdminTab(tab)}
      reporting={reporting}
      registrationSwitch={registrationSwitch}
      foundingInvitations={foundingInvitations}
      session={session.data}
      shell={{ profiles: shell.profiles.data ?? [], logout: shell.logout }}
      workspace={workspace}
      aiBudget={aiBudget}
      aiRouting={aiRouting}
      aiBilling={aiBilling}
      scanQuota={scanQuota}
    />
  );
}
