import { canManageMember } from '../../application/memberDisplay';
import type { HouseholdMember, HouseholdMemberRole } from '../../application/memberPorts';
import { HouseholdMemberRowContent } from './HouseholdMemberRowContent';

type Props = {
  member: HouseholdMember;
  viewerRole: HouseholdMemberRole;
  selected: boolean;
  onSelect: (accountId: string, trigger: HTMLButtonElement) => void;
};

export function HouseholdMemberRow({ member, viewerRole, selected, onSelect }: Props) {
  const manageable = canManageMember(viewerRole, member);

  return (
    <li className="household-member-item">
      <div className="household-member-row">
        <HouseholdMemberRowContent member={member} />
        {manageable && (
          <button
            type="button"
            className="household-member-edit"
            aria-label={`Sửa quyền cho ${member.displayName}`}
            aria-pressed={selected}
            onClick={(event) => {
              event.currentTarget.focus();
              onSelect(member.accountId, event.currentTarget);
            }}
          >
            <span className="household-member-edit-label">Sửa quyền</span>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path
                d="m9 5 7 7-7 7"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </button>
        )}
      </div>
    </li>
  );
}
