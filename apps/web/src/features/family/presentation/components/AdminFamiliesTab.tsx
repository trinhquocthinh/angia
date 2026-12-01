import type { Account, Family } from '../../application/ports';
import type { useFoundingInvitations } from '../../application/useFoundingInvitations';
import type { useRegistrationSwitch } from '../../application/useRegistrationSwitch';
import { AccountsPanel } from './AccountsPanel';
import { FamilyAccessCard } from './FamilyAccessCard';
import { FamilyCards } from './FamilyCards';
import { FoundingInvitationsCard } from './FoundingInvitationsCard';
import { ProfileLinksCard } from './ProfileLinksCard';
import { RegistrationSwitchCard } from './RegistrationSwitchCard';

type AdminFamiliesTabProps = {
  registrationSwitch: ReturnType<typeof useRegistrationSwitch>;
  foundingInvitations: ReturnType<typeof useFoundingInvitations>;
  accounts: Account[];
  families: Family[];
  accountQuery: string;
  onAccountQuery: (query: string) => void;
  currentFamilyId: string | null;
  csrfToken: string;
};

export function AdminFamiliesTab(props: AdminFamiliesTabProps) {
  return (
    <div className="flex min-w-0 flex-col gap-6">
      <section aria-label="Đăng ký và lời mời lập nhà" className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <RegistrationSwitchCard {...props.registrationSwitch} />
        <FoundingInvitationsCard {...props.foundingInvitations} />
      </section>
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        <div className="flex min-w-0 flex-col gap-6 lg:col-span-8">
          <AccountsPanel
            accounts={props.accounts}
            families={props.families}
            search={props.accountQuery}
            onSearch={props.onAccountQuery}
          />
          <FamilyCards
            families={props.families}
            accounts={props.accounts}
            currentFamilyId={props.currentFamilyId}
          />
        </div>
        <aside className="flex min-w-0 flex-col gap-6 lg:col-span-4">
          <ProfileLinksCard families={props.families} accounts={props.accounts} csrfToken={props.csrfToken} />
          <FamilyAccessCard />
        </aside>
      </div>
    </div>
  );
}
