import type { HouseholdMember } from '../../application/memberPorts';
import { HouseholdMemberRoleBadge } from './HouseholdMemberRoleBadge';
import { MemberAvatar } from './MemberAvatar';

type Props = { member: HouseholdMember };

export function HouseholdMemberRowContent({ member }: Props) {
  return (
    <>
      <div className="household-member-row-main">
        <MemberAvatar member={member} />
        <div className="household-member-row-identity">
          <span className="household-member-name">{member.displayName}</span>
          {member.isSelf && <span className="household-member-self-badge">(Bạn)</span>}
        </div>
      </div>
      <HouseholdMemberRoleBadge member={member} />
    </>
  );
}
