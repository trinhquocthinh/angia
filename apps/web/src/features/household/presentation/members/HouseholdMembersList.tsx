import type { ProfileListItem } from '@src/features/profiles/application/ports';
import { HouseholdUnlinkedProfiles } from './HouseholdUnlinkedProfiles';
import type { HouseholdMember, HouseholdMemberRole } from '../../application/memberPorts';
import { HouseholdMemberRow } from './HouseholdMemberRow';
import { HouseholdMembersEmpty } from './HouseholdMembersEmpty';

type Props = {
  profiles?: ProfileListItem[] | undefined;
  onLinkProfile?: ((profile: ProfileListItem) => void) | undefined;
  members: HouseholdMember[];
  viewerRole: HouseholdMemberRole;
  selectedId: string | null;
  onSelect: (accountId: string, trigger: HTMLButtonElement) => void;
};

export function HouseholdMembersList({
  profiles,
  onLinkProfile,
  members,
  viewerRole,
  selectedId,
  onSelect,
}: Props) {
  const unlinkedProfiles =
    viewerRole === 'main' ? (profiles ?? []).filter((profile) => !profile.hasLinkedAccount) : [];
  return (
    <div className="household-members-rail">
      <header className="household-members-rail-head">
        <h2 id="household-members-section-title">Thành viên &amp; Phân quyền</h2>
        {viewerRole === 'main' && (
          <p>Chọn thành viên đã có tài khoản để xem và điều chỉnh quyền trong nhà.</p>
        )}
      </header>
      <section className="household-members-group" aria-labelledby="household-linked-title">
        <div className="household-members-group-head">
          <h3 id="household-linked-title">Thành viên có tài khoản</h3>
          <span>{members.length} người</span>
        </div>
        <ul className="household-members-list">
          {members.map((member) => (
            <HouseholdMemberRow
              key={member.accountId}
              member={member}
              viewerRole={viewerRole}
              selected={selectedId === member.accountId}
              onSelect={onSelect}
            />
          ))}
        </ul>
      </section>
      <HouseholdUnlinkedProfiles profiles={unlinkedProfiles} onLinkProfile={onLinkProfile} />
      {members.length <= 1 && unlinkedProfiles.length === 0 && (
        <HouseholdMembersEmpty viewerRole={viewerRole} />
      )}
    </div>
  );
}
