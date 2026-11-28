import type { TimelineEvent } from '@angia/contracts';

type TimelineCategory = 'medications' | 'vitals' | 'labs' | 'pain' | 'revisits';
export type TimelineFilter = 'all' | TimelineCategory;

export type TimelineDayGroup = {
  date: string;
  events: TimelineEvent[];
};

export const TIMELINE_FILTERS: readonly { id: TimelineFilter; label: string }[] = [
  { id: 'all', label: 'Tất cả' },
  { id: 'medications', label: 'Thuốc' },
  { id: 'vitals', label: 'Chỉ số' },
  { id: 'labs', label: 'Xét nghiệm' },
  { id: 'pain', label: 'Đau nhức' },
  { id: 'revisits', label: 'Tái khám' },
];

const CATEGORY_BY_KIND: Record<TimelineEvent['kind'], TimelineCategory> = {
  prescription: 'medications',
  as_needed_dose: 'medications',
  course_stopped: 'medications',
  adherence_period: 'medications',
  measurement: 'vitals',
  temperature: 'vitals',
  lab_result: 'labs',
  pain_entry: 'pain',
  pain_issue_status: 'pain',
  exercise_started: 'pain',
  revisit: 'revisits',
};

function timelineEventCategory(kind: TimelineEvent['kind']): TimelineCategory {
  return CATEGORY_BY_KIND[kind];
}

export function filterTimelineEvents(events: TimelineEvent[], filter: TimelineFilter): TimelineEvent[] {
  if (filter === 'all') return events;
  return events.filter((event) => timelineEventCategory(event.kind) === filter);
}

export function timelineFilterCounts(events: TimelineEvent[]): Record<TimelineFilter, number> {
  const counts: Record<TimelineFilter, number> = {
    all: events.length,
    medications: 0,
    vitals: 0,
    labs: 0,
    pain: 0,
    revisits: 0,
  };
  for (const event of events) counts[timelineEventCategory(event.kind)] += 1;
  return counts;
}

/** Gom các sự kiện liên tiếp/cùng ngày theo `event.date` giữ nguyên thứ tự trả về từ API. */
export function groupTimelineByDay(events: TimelineEvent[]): TimelineDayGroup[] {
  const groups: TimelineDayGroup[] = [];
  for (const event of events) {
    const current = groups.at(-1);
    if (current && current.date === event.date) {
      current.events.push(event);
    } else {
      groups.push({ date: event.date, events: [event] });
    }
  }
  return groups;
}
