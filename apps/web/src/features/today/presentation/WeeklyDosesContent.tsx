import type { DoseWeek } from '@angia/contracts';
import type { ProfileListItem, ProfileSession } from '@src/features/profiles/application/ports';
import { findNextScheduledDay } from '../domain/findNextScheduledDay';
import {
  buildDayTimeline,
  defaultSelectedDate,
  hasAnyDoseInWeek,
  summarizeDay,
} from '../domain/summarizeDoseWeek';
import { DaySummaryBar } from './DaySummaryBar';
import { EmptyDayCard } from './EmptyDayCard';
import { EmptyWeekCard } from './EmptyWeekCard';
import { TimelineSlotCard } from './TimelineSlotCard';
import { WeekStrip } from './WeekStrip';

type Props = {
  week: DoseWeek;
  session: ProfileSession;
  selectedDate: string | null;
  profiles: readonly ProfileListItem[];
  onSelectDate: (date: string) => void;
  onPrevWeek: () => void;
  onNextWeek: () => void;
  onGoToday: () => void;
};

function deriveWeekSelection(week: DoseWeek, selectedDate: string | null) {
  const activeDate = week.days.some((day) => day.date === selectedDate)
    ? selectedDate!
    : defaultSelectedDate(week);
  const selectedDay = week.days.find((day) => day.date === activeDate) ?? week.days[0]!;
  const isCurrentWeek = week.days.some((day) => day.date === week.today);
  const isToday = selectedDay.date === week.today;
  const planned = selectedDay.date > week.today;
  const daySummary = summarizeDay(selectedDay);
  const blocks = buildDayTimeline(selectedDay);
  const nextSlot = isToday ? blocks.find((block) => block.pendingCount > 0)?.slot : undefined;
  const nextScheduledDay = isToday ? findNextScheduledDay(week) : null;
  return { selectedDay, isCurrentWeek, isToday, planned, daySummary, blocks, nextSlot, nextScheduledDay };
}

export function WeeklyDosesContent({
  week,
  session,
  selectedDate,
  profiles,
  onSelectDate,
  onPrevWeek,
  onNextWeek,
  onGoToday,
}: Props) {
  const main = session.role === 'main';
  const weekHasDoses = hasAnyDoseInWeek(week);
  const { selectedDay, isCurrentWeek, isToday, planned, daySummary, blocks, nextSlot, nextScheduledDay } =
    deriveWeekSelection(week, selectedDate);

  return (
    <div className="flex flex-col gap-5">
      <WeekStrip
        week={week}
        selectedDate={selectedDay.date}
        isCurrentWeek={isCurrentWeek}
        onSelectDate={onSelectDate}
        onPrevWeek={onPrevWeek}
        onNextWeek={onNextWeek}
        onGoToday={onGoToday}
      />
      {!weekHasDoses ? (
        <EmptyWeekCard week={week} main={main} profiles={profiles} />
      ) : daySummary.totalCount === 0 ? (
        <EmptyDayCard
          date={selectedDay.date}
          today={week.today}
          main={main}
          nextScheduledDay={nextScheduledDay}
          onSelectDate={onSelectDate}
          onGoToday={onGoToday}
        />
      ) : (
        <div className="week-stack">
          <DaySummaryBar
            day={selectedDay}
            summary={daySummary}
            isToday={isToday}
            main={main}
            planned={planned}
          />
          <div className="week-timeline" aria-label="Dòng thời gian liều thuốc trong ngày">
            {blocks.map((block) => (
              <TimelineSlotCard
                key={block.slot}
                block={block}
                session={session}
                isNextSlot={block.slot === nextSlot}
              />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
