import { useState } from 'react';
import { MedicationRequestError } from '@src/features/medications/application/MedicationRequestError';
import type { ProfileListItem, ProfileSession } from '@src/features/profiles/application/ports';
import { Button } from '@src/shared/ui/button/Button';
import { useDoseWeek } from '../application/useDoseWeek';
import { shiftIsoDate } from '../domain/weekCalendar';
import { createTodayRepository } from '../infrastructure/createTodayRepository';
import { ConsentRequiredCard } from './ConsentRequiredCard';
import { WeeklyDosesContent } from './WeeklyDosesContent';

const repository = createTodayRepository();

type Props = { session: ProfileSession; profiles: readonly ProfileListItem[] };

export function WeeklyDosesBoard({ session, profiles }: Props) {
  const [weekFrom, setWeekFrom] = useState<string | undefined>(undefined);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const query = useDoseWeek(repository, session, weekFrom);
  const main = session.role === 'main';

  if (query.error instanceof MedicationRequestError && query.error.code === 'ERR_CONSENT_REQUIRED') {
    return <ConsentRequiredCard main={main} />;
  }
  if (!query.enabled) return null;
  if (query.isError) {
    return (
      <div role="alert" className="today-status-card flex flex-col items-start gap-4">
        <p className="text-danger">Không thể tải liều trong tuần.</p>
        <Button variant="secondary" disabled={query.isFetching} onClick={() => void query.refetch()}>
          Thử lại
        </Button>
      </div>
    );
  }
  if (!query.data) {
    return (
      <div className="today-status-card flex flex-col gap-3">
        <p role="status" className="text-text-secondary">
          Đang tải liều trong tuần…
        </p>
        <div className="reminder-skeleton-bar w-2/3" aria-hidden="true" />
        <div className="reminder-skeleton-bar w-1/2" aria-hidden="true" />
      </div>
    );
  }

  const week = query.data;
  const goToday = () => {
    setWeekFrom(undefined);
    setSelectedDate(week.today);
  };
  const stepWeek = (delta: number) => {
    setWeekFrom(shiftIsoDate(week.from, delta));
    setSelectedDate(null);
  };
  return (
    <WeeklyDosesContent
      week={week}
      session={session}
      selectedDate={selectedDate}
      profiles={profiles}
      onSelectDate={setSelectedDate}
      onPrevWeek={() => stepWeek(-7)}
      onNextWeek={() => stepWeek(7)}
      onGoToday={goToday}
    />
  );
}
