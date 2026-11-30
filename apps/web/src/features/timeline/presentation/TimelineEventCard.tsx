import type { TimelineEvent } from '@angia/contracts';
import { TimelineEventDetails } from './TimelineEventDetails';
import { TimelineEventIcon } from './TimelineEventIcon';

const labels: Record<TimelineEvent['kind'], string> = {
  prescription: 'Đơn thuốc',
  lab_result: 'Phiếu xét nghiệm',
  measurement: 'Số đo',
  temperature: 'Nhiệt độ',
  as_needed_dose: 'Liều Khi cần',
  course_stopped: 'Dừng thuốc',
  adherence_period: 'Giai đoạn thực tế',
  revisit: 'Lịch tái khám',
  pain_entry: 'Lần ghi đau',
  pain_issue_status: 'Vấn đề đau',
  exercise_started: 'Bắt đầu bài tập',
};

type Props = { event: TimelineEvent; profileId: string | undefined };

export function TimelineEventCard({ event, profileId }: Props) {
  return (
    <article className="timeline-leaf-card flex min-w-0 items-start gap-3 p-3.5 sm:gap-3.5 sm:p-4">
      <TimelineEventIcon event={event} size={36} />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-body font-semibold text-accent">{labels[event.kind]}</h3>
          {event.time && (
            <time
              dateTime={`${event.date}T${event.time}`}
              className="rounded-full border border-border/35 bg-bg px-2.5 py-0.5 text-caption font-medium text-text-secondary tabular-nums"
            >
              {event.time}
            </time>
          )}
        </div>
        <div className="mt-2 space-y-1.5 text-caption break-words text-text-primary">
          <TimelineEventDetails event={event} profileId={profileId} />
        </div>
      </div>
    </article>
  );
}
