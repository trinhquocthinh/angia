import type { ProfileListItem } from '@src/features/profiles/application/ports';
import { useRef, useState } from 'react';
import { canManageMember } from '../../application/memberDisplay';
import type { HouseholdMember, HouseholdMemberRole } from '../../application/memberPorts';
import { MemberDetailPanel } from './MemberDetailPanel';
import { HouseholdMembersList } from './HouseholdMembersList';

type Props = {
  profiles?: ProfileListItem[] | undefined;
  onLinkProfile?: ((profile: ProfileListItem) => void) | undefined;
  members: HouseholdMember[];
  viewerRole: HouseholdMemberRole;
  csrfToken: string;
  onReload: () => Promise<void>;
};

export function HouseholdMembersSection({
  profiles,
  onLinkProfile,
  members,
  viewerRole,
  csrfToken,
  onReload,
}: Props) {
  const returnFocusRef = useRef<HTMLButtonElement | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [panelNotice, setPanelNotice] = useState<string | null>(null);
  const canManageAny = viewerRole === 'main';
  const selectedMember = canManageAny
    ? (members.find((item) => item.accountId === selectedId && canManageMember(viewerRole, item)) ?? null)
    : null;

  function closeDetail() {
    setPanelNotice(null);
    setSelectedId(null);
  }

  return (
    <section className="household-members-directory" aria-labelledby="household-members-section-title">
      <HouseholdMembersList
        profiles={profiles}
        onLinkProfile={onLinkProfile}
        members={members}
        viewerRole={viewerRole}
        selectedId={selectedMember?.accountId ?? null}
        onSelect={(accountId, trigger) => {
          returnFocusRef.current = trigger;
          setPanelNotice(null);
          setSelectedId(accountId);
        }}
      />
      {canManageAny && (
        <MemberDetailPanel
          returnFocusRef={returnFocusRef}
          member={selectedMember}
          notice={panelNotice}
          viewerRole={viewerRole}
          csrfToken={csrfToken}
          onReload={onReload}
          onClose={closeDetail}
          onNotFound={(message) => {
            setSelectedId(null);
            setPanelNotice(message);
          }}
        />
      )}
    </section>
  );
}
