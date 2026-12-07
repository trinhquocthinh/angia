import type { DoseWeek } from '@angia/contracts';
import { Link } from '@tanstack/react-router';
import { formatWeekRange } from '../domain/weekCalendar';
import { WeekIcon } from './WeekIcon';

type Props = {
  week: DoseWeek;
  main: boolean;
  singleProfileId: string | null;
};

export function EmptyWeekCard({ week, main, singleProfileId }: Props) {
  const range = formatWeekRange(week.from, week.to);
  return (
    <section className="week-empty-card" aria-label="Tuần không có liều">
      <div className="week-empty-illustration week-empty-illustration-week" aria-hidden="true">
        <WeekIcon name="empty-calendar" size={42} />
      </div>
      <h2 className="week-empty-title">
        {main ? 'Tuần này cả nhà không có liều thuốc nào' : 'Tuần này bạn không có liều thuốc nào'}
      </h2>
      <p className="week-empty-desc">
        Tuần {range} chưa có lịch nhắc thuốc. Bạn có thể chuyển sang tuần khác hoặc cài đặt khung giờ nhắc.
      </p>
      {main ? (
        singleProfileId ? (
          <Link
            to="/profiles/$profileId/reminders"
            params={{ profileId: singleProfileId }}
            className="week-btn-secondary"
          >
            <WeekIcon name="settings" size={18} />
            <span>Cài đặt nhắc thuốc</span>
          </Link>
        ) : (
          <Link to="/" search={{ view: 'profiles' }} className="week-btn-secondary">
            <WeekIcon name="settings" size={18} />
            <span>Cài đặt nhắc thuốc</span>
          </Link>
        )
      ) : (
        <Link to="/my-profile" className="week-btn-secondary">
          <WeekIcon name="settings" size={18} />
          <span>Cài đặt nhắc thuốc</span>
        </Link>
      )}
    </section>
  );
}
