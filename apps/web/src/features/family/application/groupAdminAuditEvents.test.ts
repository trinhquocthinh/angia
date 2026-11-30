import { describe, expect, it } from 'vitest';
import type { AdminAuditEvent } from './ports';
import { groupAdminAuditEvents } from './groupAdminAuditEvents';

function makeEvent(id: string, occurredAt: string): AdminAuditEvent {
  return {
    id,
    occurredAt,
    actorAccountId: 'system_admin',
    familyId: null,
    targetAccountId: null,
    targetProfileId: null,
    action: 'account_locked',
    metadata: {},
  };
}

describe('groupAdminAuditEvents', () => {
  it('TC-841: gom sự kiện theo ngày Việt Nam và giữ nguyên thứ tự API', () => {
    const events = [
      makeEvent('1', '2026-11-27T02:00:00Z'), // 27/11/2026 09:00 VN
      makeEvent('2', '2026-11-26T18:04:00Z'), // 27/11/2026 01:04 VN
      makeEvent('3', '2026-11-26T16:59:00Z'), // 26/11/2026 23:59 VN
    ];
    const groups = groupAdminAuditEvents(events);
    expect(groups).toHaveLength(2);
    expect(groups[0]?.dayLabel).toBe('27/11/2026');
    expect(groups[0]?.events.map((event) => event.id)).toEqual(['1', '2']);
    expect(groups[1]?.dayLabel).toBe('26/11/2026');
    expect(groups[1]?.events.map((event) => event.id)).toEqual(['3']);
  });

  it('trả về danh sách rỗng khi chưa có sự kiện', () => {
    expect(groupAdminAuditEvents([])).toEqual([]);
  });
});
