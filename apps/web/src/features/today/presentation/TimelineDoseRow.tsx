import { ProfileAgeAvatar } from '@src/features/profiles/presentation/components/ProfileAgeAvatar';
import type { ProfileSession } from '@src/features/profiles/application/ports';
import type { TimelineDoseEntry } from '../domain/summarizeDoseWeek';
import { DoseActionControl } from './DoseActionControl';

export function TimelineDoseRow({ entry, session }: { entry: TimelineDoseEntry; session: ProfileSession }) {
  const isTaken = entry.slot.confirmation !== null;
  return (
    <li className={`week-dose-row ${isTaken ? 'is-taken' : ''}`}>
      <div className="week-dose-left">
        <span className="week-avatar-wrap" aria-hidden="true">
          <ProfileAgeAvatar
            displayName={entry.profile.displayName}
            birthYear={entry.profile.birthYear}
            size={36}
          />
        </span>
        <div className="week-med-content">
          <div className="week-member-time-line tabular-nums">
            <span className="week-member-tag">{entry.profile.displayName}</span>
            <span className="week-time-tag">· {entry.time}</span>
          </div>
          <ul className="week-med-list">
            {entry.slot.medications.map((med, index) => {
              const title = [med.name, med.strength].filter(Boolean).join(' ');
              const detail = [med.quantityPerDose, med.doseUnit].filter(Boolean).join(' ');
              return (
                <li key={index} className="week-med-entry">
                  <span className="week-med-name tabular-nums">{title}</span>
                  {detail && <span className="week-med-detail">{detail}</span>}
                </li>
              );
            })}
          </ul>
        </div>
      </div>
      <DoseActionControl slot={entry.slot} session={session} />
    </li>
  );
}
