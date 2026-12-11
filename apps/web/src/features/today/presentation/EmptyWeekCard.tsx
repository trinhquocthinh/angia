import type { DoseWeek } from '@angia/contracts';
import { formatWeekRange } from '../domain/weekCalendar';
import { WeekIcon } from './WeekIcon';

type Props = {
  week: DoseWeek;
  main: boolean;
};

export function EmptyWeekCard({ week, main }: Props) {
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
        Tuần {range} chưa có lịch nhắc thuốc. Bạn có thể chuyển sang tuần khác để xem lịch uống thuốc.
      </p>
    </section>
  );
}
