import { ClayIcon } from '@src/shared/ui/ClayIcon';

export function HouseholdInvitationLinkRoleCard({ role }: { role: 'main' | 'member' | undefined }) {
  const manager = role === 'main';
  return (
    <div className="household-invite-link-role-card">
      <ClayIcon name={manager ? 'manager' : 'member'} size={40} />
      <div className="household-invite-link-role-body">
        <span className="household-invite-link-role-kicker">Vai trò trong nhà</span>
        <strong>{manager ? 'Đồng quản lý' : 'Thành viên'}</strong>
        <span>
          {manager ? 'Quản lý hồ sơ sức khỏe và thành viên trong nhà' : 'Xem hồ sơ sức khỏe được liên kết'}
        </span>
      </div>
    </div>
  );
}
