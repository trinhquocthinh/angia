import type { NextScheduledDay } from '../domain/findNextScheduledDay';
import { formatFullVietnameseDate, formatShortVietnameseDate } from '../domain/weekCalendar';
import { WeekIcon } from './WeekIcon';

type Props = {
  date: string;
  today: string;
  main: boolean;
  nextScheduledDay?: NextScheduledDay | null;
  onSelectDate?: (date: string) => void;
  onGoToday: () => void;
};

export function EmptyDayCard({ date, today, main, nextScheduledDay, onSelectDate, onGoToday }: Props) {
  const fullDate = formatFullVietnameseDate(date);
  const nextForToday = date === today ? (nextScheduledDay ?? null) : null;
  return (
    <section className="week-empty-card" aria-label="Ngày không có liều">
      <div className="week-empty-illustration" aria-hidden="true">
        <WeekIcon name="empty-clock" size={34} />
      </div>
      <h2 className="week-empty-title">Không có liều nào trong ngày này</h2>
      <p className="week-empty-desc">
        {nextForToday
          ? `Hôm nay không còn khung giờ nhắc thuốc nào. Lịch nhắc tiếp theo bắt đầu vào ${formatFullVietnameseDate(nextForToday.date)} (${nextForToday.slotCount} buổi).`
          : main
            ? `Không có mốc giờ dùng thuốc nào cho cả nhà vào ${fullDate}.`
            : `Không có mốc giờ dùng thuốc nào của bạn vào ${fullDate}.`}
      </p>
      {nextForToday && onSelectDate && (
        <button
          type="button"
          className="week-btn-secondary cursor-pointer"
          onClick={() => onSelectDate(nextForToday.date)}
        >
          <span>
            Xem lịch {formatShortVietnameseDate(nextForToday.date)} ({nextForToday.slotCount} buổi)
          </span>
          <WeekIcon name="chevron-right" size={18} />
        </button>
      )}
      {date !== today && (
        <button type="button" className="week-btn-outline" onClick={onGoToday}>
          <WeekIcon name="chevron-left" size={18} />
          <span>Về hôm nay ({formatShortVietnameseDate(today)})</span>
        </button>
      )}
    </section>
  );
}
