import { AccountMenuItem } from './AccountMenuItem';
import type { AccountMenuProps } from './accountMenuTypes';

export function AccountMenuDestinations({
  session,
  showHouseholdLink = true,
  onClose,
}: Pick<AccountMenuProps, 'session' | 'showHouseholdLink'> & { onClose?: (() => void) | undefined }) {
  if (!session.account.healthProfileId && !session.account.isSystemAdmin && !session.family) return null;
  return (
    <div className="account-menu-links">
      {session.family && showHouseholdLink && (
        <AccountMenuItem
          to="/family/home"
          icon="home"
          label="Nhà của tôi"
          description="Thành viên & thông tin nhà"
          className={showHouseholdLink === 'desktop' ? 'account-menu-desktop-only' : undefined}
          onClose={onClose}
        />
      )}
      {session.account.healthProfileId &&
        (session.role === 'main' ? (
          <AccountMenuItem
            to="/profiles/$profileId"
            params={{ profileId: session.account.healthProfileId }}
            icon="profile"
            label="Hồ sơ của tôi"
            description="Sổ sức khỏe cá nhân của bạn"
            onClose={onClose}
          />
        ) : (
          <AccountMenuItem
            to="/me/medications"
            icon="profile"
            label="Hồ sơ của tôi"
            description="Thuốc & sức khoẻ của bạn"
            onClose={onClose}
          />
        ))}
      {session.account.isSystemAdmin && (
        <AccountMenuItem
          to="/admin"
          icon="settings"
          label="Quản trị hệ thống"
          description="Tài khoản & gia đình"
          onClose={onClose}
        />
      )}
    </div>
  );
}
