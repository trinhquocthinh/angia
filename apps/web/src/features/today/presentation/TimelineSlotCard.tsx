import type { ProfileSession } from '@src/features/profiles/application/ports';
import { type TimelineSlotBlock, type WeeklySlotKind, doseCountLabel } from '../domain/summarizeDoseWeek';
import { TimelineDoseRow } from './TimelineDoseRow';
import { WeekIcon, type WeekIconName } from './WeekIcon';

const SLOT_ICON: Record<WeeklySlotKind, WeekIconName> = {
  morning: 'slot-morning',
  noon: 'slot-noon',
  afternoon: 'slot-morning',
  evening: 'slot-evening',
};

export function TimelineSlotCard({
  block,
  session,
  isNextSlot,
}: {
  block: TimelineSlotBlock;
  session: ProfileSession;
  isNextSlot: boolean;
}) {
  // Buổi của ngày tới chưa có lời nhắc (reminderId null): không đếm trạng thái dùng (BR-092).
  const planned = block.entries.every((entry) => entry.slot.reminderId === null);
  const allTaken = block.pendingCount === 0 && block.totalCount > 0;
  return (
    <section className="week-slot-block" aria-label={`Buổi ${block.label}`}>
      <span className={`week-slot-node ${allTaken || isNextSlot ? 'is-active' : ''}`} aria-hidden="true">
        {allTaken ? (
          <WeekIcon name="check" size={14} />
        ) : isNextSlot ? (
          <WeekIcon name="node-dot" size={12} />
        ) : null}
      </span>
      <div className={`week-slot-card ${isNextSlot ? 'is-next' : ''}`}>
        <div className="week-slot-header">
          <div className="week-slot-title-wrap">
            <span className="week-slot-icon" aria-hidden="true">
              <WeekIcon name={SLOT_ICON[block.slot]} size={18} />
            </span>
            <div>
              <h3 className="week-slot-name tabular-nums">
                {block.label} · {block.timeRange}
              </h3>
              <p className="week-slot-time-meta">
                {block.memberNames.join(', ')} · {block.totalCount} buổi
              </p>
            </div>
          </div>
          {!planned && (
            <span className={`week-slot-pill tabular-nums ${isNextSlot ? 'is-next' : ''}`}>
              {doseCountLabel(block.takenCount, block.pendingCount)}
            </span>
          )}
        </div>
        <ul className="week-dose-list">
          {block.entries.map((entry) => (
            <TimelineDoseRow
              key={`${entry.profile.profileId}-${entry.slot.slot}-${entry.slot.scheduledAt}`}
              entry={entry}
              session={session}
            />
          ))}
        </ul>
      </div>
    </section>
  );
}
