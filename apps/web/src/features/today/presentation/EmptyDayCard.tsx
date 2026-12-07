import { formatFullVietnameseDate, formatShortVietnameseDate } from '../domain/weekCalendar';
import { WeekIcon } from './WeekIcon';

type Props = {
  date: string;
  today: string;
  main: boolean;
  onGoToday: () => void;
};

export function EmptyDayCard({ date, today, main, onGoToday }: Props) {
  const fullDate = formatFullVietnameseDate(date);
  return (
    <section className="week-empty-card" aria-label="Ngày không có liều">
      <div className="week-empty-illustration" aria-hidden="true">
        <WeekIcon name="empty-clock" size={34} />
      </div>
      <h2 className="week-empty-title">Không có liều nào trong ngày này</h2>
      <p className="week-empty-desc">
        {main
          ? `Không có mốc giờ dùng thuốc nào cho cả nhà vào ${fullDate}.`
          : `Không có mốc giờ dùng thuốc nào của bạn vào ${fullDate}.`}
      </p>
      {date !== today && (
        <button type="button" className="week-btn-outline" onClick={onGoToday}>
          <WeekIcon name="chevron-left" size={18} />
          <span>Về hôm nay ({formatShortVietnameseDate(today)})</span>
        </button>
      )}
    </section>
  );
}
