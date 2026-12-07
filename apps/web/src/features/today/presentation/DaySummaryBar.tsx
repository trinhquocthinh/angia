import type { DoseWeekDay } from '@angia/contracts';
import { ProfileAgeAvatar } from '@src/features/profiles/presentation/components/ProfileAgeAvatar';
import { type DaySummary, doseCountLabel } from '../domain/summarizeDoseWeek';
import { formatShortVietnameseDate } from '../domain/weekCalendar';

type Props = {
  day: DoseWeekDay;
  summary: DaySummary;
  isToday: boolean;
  main: boolean;
  planned: boolean;
};

export function DaySummaryBar({ day, summary, isToday, main, planned }: Props) {
  const dateHeading = `${formatShortVietnameseDate(day.date)}${isToday ? ' (Hôm nay)' : ''}`;
  const totalCountText = doseCountLabel(summary.takenCount, summary.pendingCount, planned);
  return (
    <section className="week-summary-bar" aria-label="Tóm tắt liều trong ngày">
      <div className="week-summary-header">
        <div className="flex flex-wrap items-baseline gap-2.5">
          <h2 className="week-summary-title">{dateHeading}</h2>
          <span className="text-caption text-text-secondary">
            {main ? 'Tổng buổi cả nhà' : 'Hồ sơ của bạn'}
          </span>
        </div>
      </div>
      <div className="week-summary-body">
        <div className="week-summary-total">
          <span className="week-summary-total-num tabular-nums">{totalCountText}</span>
          <span className="text-caption text-text-secondary">
            {main
              ? `${summary.members.length} thành viên có liều trong ngày`
              : `${summary.totalCount} buổi trong ngày`}
          </span>
        </div>
        {summary.members.length > 0 && (
          <div className="week-summary-members">
            <span className="week-summary-members-label">Theo thành viên</span>
            {/* Danh sách cuộn ngang trên mobile phải nhận focus bàn phím để cuộn được (axe scrollable-region-focusable). */}
            <ul className="week-summary-member-list" aria-label="Số buổi theo thành viên" tabIndex={0}>
              {summary.members.map((member) => (
                <li key={member.profileId} className="week-summary-member-card">
                  <div className="week-summary-member-top">
                    <span className="week-avatar-wrap week-avatar-sm" aria-hidden="true">
                      <ProfileAgeAvatar
                        displayName={member.displayName}
                        birthYear={member.birthYear}
                        size={30}
                      />
                    </span>
                    <span className="week-summary-member-name">{member.displayName}</span>
                  </div>
                  <span className="week-summary-member-count tabular-nums">
                    {doseCountLabel(member.takenCount, member.pendingCount, planned)}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </section>
  );
}
