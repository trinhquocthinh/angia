import { useState } from 'react';
import type { DoseWeek } from '@angia/contracts';
import { Link } from '@tanstack/react-router';
import type { ProfileListItem } from '@src/features/profiles/application/ports';
import { formatWeekRange } from '../domain/weekCalendar';
import { LazyReminderProfilePickerSheet } from './LazyReminderProfilePickerSheet';
import { WeekIcon } from './WeekIcon';

type Props = {
  week: DoseWeek;
  main: boolean;
  profiles: readonly ProfileListItem[];
};

function ReminderSettingsAction({
  main,
  confirmedProfiles,
  onOpenPicker,
}: {
  main: boolean;
  confirmedProfiles: readonly ProfileListItem[];
  onOpenPicker: () => void;
}) {
  if (!main) {
    return (
      <Link to="/my-profile" className="week-btn-secondary">
        <WeekIcon name="settings" size={18} />
        <span>Cài đặt nhắc thuốc</span>
      </Link>
    );
  }
  if (confirmedProfiles.length === 1) {
    return (
      <Link
        to="/profiles/$profileId/reminders"
        params={{ profileId: confirmedProfiles[0]!.id }}
        className="week-btn-secondary"
      >
        <WeekIcon name="settings" size={18} />
        <span>Cài đặt nhắc thuốc</span>
      </Link>
    );
  }
  if (confirmedProfiles.length >= 2) {
    return (
      <button type="button" onClick={onOpenPicker} className="week-btn-secondary cursor-pointer">
        <WeekIcon name="settings" size={18} />
        <span>Cài đặt nhắc thuốc</span>
      </button>
    );
  }
  return (
    <Link to="/" search={{ view: 'profiles' }} className="week-btn-secondary">
      <WeekIcon name="settings" size={18} />
      <span>Cài đặt nhắc thuốc</span>
    </Link>
  );
}

export function EmptyWeekCard({ week, main, profiles }: Props) {
  const [pickerOpen, setPickerOpen] = useState(false);
  const range = formatWeekRange(week.from, week.to);
  const confirmedProfiles = main ? profiles.filter((profile) => profile.consentStatus === 'confirmed') : [];
  const hiddenUnconfirmedCount = main ? profiles.length - confirmedProfiles.length : 0;

  return (
    <>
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
        <ReminderSettingsAction
          main={main}
          confirmedProfiles={confirmedProfiles}
          onOpenPicker={() => setPickerOpen(true)}
        />
      </section>
      {main && confirmedProfiles.length >= 2 && (
        <LazyReminderProfilePickerSheet
          open={pickerOpen}
          profiles={confirmedProfiles}
          hiddenUnconfirmedCount={hiddenUnconfirmedCount}
          onClose={() => setPickerOpen(false)}
        />
      )}
    </>
  );
}
