import type { TimelineEvent } from '@angia/contracts';
import { BodyRegionIcon } from '@src/features/painJournal/presentation/BodyRegionIcon';
import {
  ProfileSectionIcon,
  type ProfileSectionIconName,
} from '@src/features/profiles/presentation/components/ProfileSectionIcon';

const EVENT_ICONS: Record<TimelineEvent['kind'], ProfileSectionIconName> = {
  prescription: 'receipt_long',
  lab_result: 'science',
  measurement: 'monitor_heart',
  temperature: 'thermostat',
  as_needed_dose: 'medication',
  course_stopped: 'medication',
  adherence_period: 'medication',
  revisit: 'event',
  pain_entry: 'accessibility_new',
  pain_issue_status: 'accessibility_new',
  exercise_started: 'accessibility_new',
};

export function TimelineEventIcon({ event, size = 36 }: { event: TimelineEvent; size?: number }) {
  if (event.kind === 'measurement' && event.data.kind === 'glucose') {
    return (
      <img
        src="/images/profile-sections/metric-glucose.svg"
        alt=""
        width={size}
        height={size}
        loading="lazy"
        decoding="async"
        aria-hidden="true"
        className="profile-clay-icon shrink-0"
        style={{ width: size, height: size }}
      />
    );
  }
  if (
    event.kind === 'pain_entry' ||
    event.kind === 'pain_issue_status' ||
    event.kind === 'exercise_started'
  ) {
    return <BodyRegionIcon region={event.data.region} side={event.data.side} size={size} />;
  }
  return <ProfileSectionIcon name={EVENT_ICONS[event.kind]} size={size} />;
}
