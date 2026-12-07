import type { DoseWeek } from '@angia/contracts';
import { formatWeekRange } from '../domain/weekCalendar';
import { WeekDayTile } from './WeekDayTile';
import { WeekIcon } from './WeekIcon';

type Props = {
  week: DoseWeek;
  selectedDate: string;
  isCurrentWeek: boolean;
  onSelectDate: (date: string) => void;
  onPrevWeek: () => void;
  onNextWeek: () => void;
  onGoToday: () => void;
};

export function WeekStrip({
  week,
  selectedDate,
  isCurrentWeek,
  onSelectDate,
  onPrevWeek,
  onNextWeek,
  onGoToday,
}: Props) {
  const onToday = isCurrentWeek && selectedDate === week.today;
  return (
    <section className="week-card" aria-label="Dải lịch tuần">
      <div className="week-toolbar">
        <div className="flex flex-wrap items-center gap-2">
          <span className="week-range-title tabular-nums">Tuần {formatWeekRange(week.from, week.to)}</span>
          <span className="text-caption text-text-secondary">· Giờ Việt Nam</span>
        </div>
        <div className="week-controls">
          <button
            type="button"
            className={`week-btn-today ${onToday ? 'is-current' : ''}`}
            onClick={onGoToday}
          >
            Hôm nay
          </button>
          <button type="button" className="week-icon-btn" aria-label="Tuần trước" onClick={onPrevWeek}>
            <WeekIcon name="chevron-left" size={20} />
          </button>
          <button type="button" className="week-icon-btn" aria-label="Tuần sau" onClick={onNextWeek}>
            <WeekIcon name="chevron-right" size={20} />
          </button>
        </div>
      </div>
      <div className="week-day-grid" role="group" aria-label="Chọn ngày trong tuần">
        {week.days.map((day) => (
          <WeekDayTile
            key={day.date}
            day={day}
            isToday={day.date === week.today}
            isSelected={day.date === selectedDate}
            onSelect={onSelectDate}
          />
        ))}
      </div>
    </section>
  );
}
