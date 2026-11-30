import { Link } from '@tanstack/react-router';
import { AdminIcon } from '@src/features/family/presentation/components/AdminIcon';
import { ProfileSectionIcon } from '@src/features/profiles/presentation/components/ProfileSectionIcon';
import { Card } from '@src/shared/ui/card/Card';

type Props = { kind: 'withdrawn' | 'consent' | 'empty'; main: boolean; profileId?: string };

const MESSAGES = {
  empty: 'Hôm nay không có liều nào.',
  withdrawn: 'Hồ sơ đã rút đồng thuận. Cần lời mời đồng thuận để đồng ý lại.',
  consent: 'Hồ sơ chưa được đồng ý lưu dữ liệu.',
} as const;

export function TodayNotice({ kind, main, profileId }: Props) {
  const empty = kind === 'empty';
  const action = empty ? (
    main && profileId ? (
      <Link className="today-notice-link" to="/profiles/$profileId/medications" params={{ profileId }}>
        <AdminIcon name="arrow_forward" size={18} />
        Xem thuốc đang dùng
      </Link>
    ) : (
      <Link className="today-notice-link" to="/my-profile" search={{ section: 'today' }}>
        <AdminIcon name="arrow_forward" size={18} />
        Xem thuốc đang dùng
      </Link>
    )
  ) : (
    <Link className="today-notice-link" to="/" search={{ view: 'profiles' }}>
      <AdminIcon name={main ? 'family_restroom' : 'manage_accounts'} size={18} />
      {main ? 'Hồ sơ gia đình' : 'Quản lý liên kết hồ sơ'}
    </Link>
  );
  return (
    <Card className="today-notice-card">
      <div className="flex flex-col items-start gap-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 items-start gap-4">
          <span className="reminder-clay-emblem" aria-hidden="true">
            <ProfileSectionIcon name={empty ? 'medication' : 'supervisor_account'} size={38} />
          </span>
          <div className="flex min-w-0 flex-col gap-1.5">
            <p className="text-body font-semibold text-text-primary">{MESSAGES[kind]}</p>
            {empty && (
              <p className="text-caption text-text-secondary">
                Kiểm tra danh sách thuốc đang dùng hoặc lịch nhắc của hồ sơ.
              </p>
            )}
            {!empty && !main && (
              <p className="text-caption text-text-secondary">
                Nhờ người chăm sóc chính gửi lời mời đồng thuận mới.
              </p>
            )}
          </div>
        </div>
        <div className="shrink-0">{action}</div>
      </div>
    </Card>
  );
}
