import { AdminIcon } from '@src/features/family/presentation/components/AdminIcon';
import type { useHouseholdInvitationLink } from '../../application/useHouseholdInvitationLink';
import { CreateHouseholdForm } from '../start/CreateHouseholdForm';
import { HouseholdClayIcon } from '../start/HouseholdClayIcon';
import { StartIcon } from '../start/StartIcon';
import { HouseholdInvitationLinkActions } from './HouseholdInvitationLinkActions';
import { HouseholdInvitationLinkRoleCard } from './HouseholdInvitationLinkRoleCard';

type Props = {
  model: ReturnType<typeof useHouseholdInvitationLink>;
  csrfToken: string;
  refresh: () => Promise<unknown>;
};

export function HouseholdInvitationLinkContent({ model, csrfToken, refresh }: Props) {
  if (model.phase === 'found_family')
    return (
      <CreateHouseholdForm token={csrfToken} invitationToken={model.invitationToken!} refresh={refresh} />
    );
  const joining = model.phase === 'join_family';
  const inspecting = model.phase === 'inspecting';
  return (
    <section className="household-start-panel household-invite-link" aria-busy={inspecting || model.busy}>
      <div className="household-start-meta">
        <span className="household-start-kicker">
          <i />
          {joining ? 'Lời mời tham gia nhà' : 'Liên kết lời mời'}
        </span>
        <span className="household-start-trust">
          <StartIcon name="shield" />
          Sổ tay chăm sóc gia đình
        </span>
      </div>
      <div className="household-invite-link-hero">
        <span className="household-invite-link-emblem" aria-hidden="true">
          <HouseholdClayIcon name="invite" />
        </span>
        <div className="household-invite-link-heading">
          <h1>{joining ? 'Nhận lời mời vào nhà' : 'Lời mời vào nhà'}</h1>
          {joining && (
            <p className="household-start-description">
              Bạn được mời tham gia một nhà với vai trò{' '}
              {model.role === 'main' ? 'Đồng quản lý' : 'Thành viên'}.
            </p>
          )}
        </div>
      </div>
      {inspecting && (
        <div className="household-invite-link-status">
          <p role="status">Đang kiểm tra lời mời…</p>
          <div className="reminder-skeleton-bar w-3/4" aria-hidden="true" />
        </div>
      )}
      {joining && <HouseholdInvitationLinkRoleCard role={model.role} />}
      {model.message && (
        <div className="household-invite-link-alert">
          <AdminIcon name="info" size={20} />
          <p role="alert" className="text-danger">
            {model.message}
          </p>
        </div>
      )}
      {!inspecting && (
        <HouseholdInvitationLinkActions model={model} csrfToken={csrfToken} joining={joining} />
      )}
      {joining && (
        <aside className="household-invite-link-note">
          <StartIcon name="shield" />
          <span>Vào nhà chưa liên kết bạn với hồ sơ sức khỏe nào. Bạn chủ động quyết định chia sẻ sau.</span>
        </aside>
      )}
    </section>
  );
}
