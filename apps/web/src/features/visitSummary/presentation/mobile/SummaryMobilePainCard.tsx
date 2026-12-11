import type { VisitSummary } from '@angia/contracts';
import { formatDay } from '@src/features/measurements/application/formatMeasurement';
import { describeBodyLocation } from '@src/features/painJournal/presentation/BodyMap2D/describeBodyLocation';
import { formatPainEntryTime } from '@src/features/painJournal/presentation/PainIssueDetail/formatPainEntryTime';

type PainIssue = VisitSummary['painIssues'][number];

function PainMobileItem({ issue }: { issue: PainIssue }) {
  const status =
    issue.status === 'tracking' ? 'Đang theo dõi' : `Đã khỏi từ ${formatDay(issue.resolvedOn ?? '')}`;
  return (
    <li className="flex flex-col gap-2 rounded-2xl border border-border bg-bg p-3.5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <p className="min-w-[min(100%,11rem)] flex-1 text-body font-semibold break-words text-text-primary">
          {describeBodyLocation(issue)}
          {issue.title && ` — ${issue.title}`}
        </p>
        <span className="inline-flex shrink-0 items-center rounded-full border border-border bg-surface px-2.5 py-0.5 text-caption font-medium text-text-secondary">
          {status}
        </span>
      </div>
      {issue.entries.length === 0 ? (
        <p className="text-caption text-text-secondary">Không có lần ghi trong khoảng này.</p>
      ) : (
        <ul className="flex flex-col gap-1">
          {issue.entries.map((entry, index) => (
            <li key={index} className="text-caption break-words text-text-primary tabular-nums">
              {formatPainEntryTime(entry.recordedAt)} · Mức {entry.level}/10
              {entry.note && ` · ${entry.note}`} · Ghi bởi{' '}
              {entry.createdBy?.displayName ?? 'Tài khoản đã xóa'}
            </li>
          ))}
        </ul>
      )}
      {issue.exercises.length > 0 && (
        <ul className="flex flex-col gap-1 border-t border-border pt-2">
          {issue.exercises.map((exercise, index) => (
            <li key={index} className="text-caption break-words text-text-secondary tabular-nums">
              Bài tập: <strong className="font-semibold text-text-primary">{exercise.name}</strong> ·{' '}
              {exercise.source === 'self'
                ? 'Tự ghi'
                : `Bác sĩ chỉ định${exercise.prescriber ? ` · ${exercise.prescriber}` : ''}`}{' '}
              ·{' '}
              {exercise.endDate
                ? `${formatDay(exercise.startDate)} – ${formatDay(exercise.endDate)}`
                : `Từ ${formatDay(exercise.startDate)}`}
              {exercise.note && ` · ${exercise.note}`}
            </li>
          ))}
        </ul>
      )}
    </li>
  );
}

// Thẻ "Đau nhức & bài tập" (BR-064): luôn hiện mọi độ tuổi, mọi mức đau cùng kiểu trung tính (BR-063).
export function SummaryMobilePainCard({ issues }: { issues: readonly PainIssue[] }) {
  return (
    <section className="profile-bento-card flex flex-col gap-3 p-5">
      <h2 className="auth-heading text-heading-2 font-semibold text-accent">Đau nhức &amp; bài tập</h2>
      {issues.length === 0 ? (
        <p className="text-caption text-text-secondary">Không có ghi nhận đau nhức trong khoảng này.</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {issues.map((issue, index) => (
            <PainMobileItem key={index} issue={issue} />
          ))}
        </ul>
      )}
    </section>
  );
}
