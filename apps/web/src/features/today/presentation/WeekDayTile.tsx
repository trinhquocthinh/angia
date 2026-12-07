import type { DoseWeekDay } from '@angia/contracts';
import { summarizeDay } from '../domain/summarizeDoseWeek';
import { formatDayNumber, weekdayLabels } from '../domain/weekCalendar';
import { WeekIcon } from './WeekIcon';

type Props = {
  day: DoseWeekDay;
  isToday: boolean;
  isSelected: boolean;
  onSelect: (date: string) => void;
};

export function WeekDayTile({ day, isToday, isSelected, onSelect }: Props) {
  const { totalCount } = summarizeDay(day);
  const isEmpty = totalCount === 0;
  const labels = weekdayLabels(day.date);
  const dayNum = formatDayNumber(day.date);
  const tileClass = [
    'week-day-tile',
    isToday ? 'is-today' : '',
    isSelected ? 'is-selected' : '',
    isEmpty ? 'is-empty' : '',
  ]
    .filter(Boolean)
    .join(' ');
  const accessibleName = isEmpty
    ? `${labels.full} ngày ${dayNum}, không có liều`
    : `${labels.full} ngày ${dayNum}${isToday ? ', hôm nay' : ''}, ${totalCount} buổi`;
  return (
    <button type="button" className={tileClass} aria-pressed={isSelected} onClick={() => onSelect(day.date)}>
      {/* Tên đọc là chữ ẩn thay cho aria-label, để không lệch với chữ viết tắt hiển thị trên mobile. */}
      <span className="sr-only">{accessibleName}</span>
      <span className="week-day-dow" aria-hidden="true">
        <span className="hidden sm:inline">
          {labels.full}
          {isToday ? ' · Nay' : ''}
        </span>
        <span className="sm:hidden">{labels.short}</span>
      </span>
      <span className="week-day-num tabular-nums" aria-hidden="true">
        {dayNum}
      </span>
      {isEmpty ? (
        <span className="week-day-meta" aria-hidden="true">
          {/* Mobile chỉ giữ chữ "Trống" để không tràn ô hẹp. */}
          <span className="hidden sm:inline-flex">
            <WeekIcon name="empty-day" size={14} />
          </span>
          <span className="hidden sm:inline">Không có liều</span>
          <span className="sm:hidden">Trống</span>
        </span>
      ) : (
        <span className="week-day-meta tabular-nums" aria-hidden="true">
          <span className="hidden sm:inline">{totalCount} buổi</span>
          <span className="sm:hidden">{totalCount}</span>
        </span>
      )}
    </button>
  );
}
