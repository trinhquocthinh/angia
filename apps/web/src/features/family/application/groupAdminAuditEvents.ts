import type { AdminAuditEvent } from './ports';
import { formatAdminVietnamTime } from './formatAdminVietnamTime';

export type AdminAuditDayGroup = {
  dayLabel: string;
  events: AdminAuditEvent[];
};

// Nhóm sự kiện nhật ký theo ngày Việt Nam (giữ nguyên thứ tự từ API).
export function groupAdminAuditEvents(events: readonly AdminAuditEvent[]): AdminAuditDayGroup[] {
  const groups: AdminAuditDayGroup[] = [];
  for (const event of events) {
    const dayLabel = formatAdminVietnamTime(event.occurredAt).slice(0, 10);
    const previous = groups.at(-1);
    if (previous && previous.dayLabel === dayLabel) {
      previous.events.push(event);
    } else {
      groups.push({ dayLabel, events: [event] });
    }
  }
  return groups;
}
