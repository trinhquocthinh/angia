import type { ReminderRecipients } from '@angia/contracts';
import { Link } from '@tanstack/react-router';
import { AdminIcon } from '@src/features/family/presentation/components/AdminIcon';
import type { PostSaveReminderPlan } from '../../application/postSaveReminderPlan';

type Props = {
  profileId: string;
  currentAccountId: string;
  plan: PostSaveReminderPlan;
  candidates: ReminderRecipients['candidates'];
  selected: string[];
  disabled: boolean;
  onToggle: (accountId: string) => void;
};

function LinkedBranchNotice({ displayName }: { displayName: string }) {
  return (
    <div className="rounded-2xl border border-border bg-accent-soft p-4 text-body text-text-primary">
      <p className="font-semibold text-accent">Đã liên kết tài khoản</p>
      <p className="mt-1 text-caption text-text-secondary">
        Hồ sơ đã liên kết tài khoản <strong className="text-text-primary">{displayName}</strong>. Thông báo
        nhắc sẽ tự gửi thẳng tới tài khoản này — bạn chỉ cần cài giờ các buổi.
      </p>
    </div>
  );
}

function MinorGuardianNotice({ profileId }: { profileId: string }) {
  return (
    <div className="flex items-start gap-3 rounded-2xl border border-border bg-accent-soft p-4">
      <span
        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-surface text-accent shadow-xs"
        aria-hidden="true"
      >
        <AdminIcon name="shield" size={20} />
      </span>
      <div className="min-w-0 space-y-1.5">
        <p className="text-body font-semibold text-text-primary">
          Nhắc thuốc gửi tới Người giám hộ (dưới 18 tuổi chưa liên kết)
        </p>
        <p className="text-caption text-text-secondary">
          Lịch nhắc gửi tự động tới 1–2 Người giám hộ đã chỉ định thay vì chọn người nhận riêng lẻ.
        </p>
        <Link
          to="/profiles/$profileId/guardians"
          params={{ profileId }}
          className="inline-flex min-h-12 items-center gap-1.5 text-button-secondary font-semibold text-accent underline underline-offset-4 hover:text-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
        >
          <span>Quản lý Người giám hộ →</span>
        </Link>
      </div>
    </div>
  );
}

function AdultRecipientCheckboxes({
  candidates,
  selected,
  currentAccountId,
  autoSuggestedSingleMain,
  disabled,
  onToggle,
}: Omit<Props, 'profileId' | 'plan'> & { autoSuggestedSingleMain: boolean }) {
  return (
    <div className="flex flex-col gap-2.5">
      <p className="text-caption text-text-secondary">
        Chọn ít nhất 1 người chăm sóc chính. Hệ thống không tự lưu khi bạn chưa bấm xác nhận.
      </p>
      {candidates.map((candidate) => {
        const checked = selected.includes(candidate.accountId);
        const isCurrent = candidate.accountId === currentAccountId;
        return (
          <label
            key={candidate.accountId}
            className={`flex min-h-16 cursor-pointer items-start gap-3 rounded-2xl border p-4 transition-colors ${
              checked ? 'border-accent bg-accent-soft' : 'border-border bg-surface'
            }`}
          >
            <span className="-m-2 flex h-12 w-12 shrink-0 items-center justify-center">
              <input
                type="checkbox"
                checked={checked}
                disabled={disabled}
                onChange={() => onToggle(candidate.accountId)}
                className="h-6 w-6 cursor-pointer rounded border-2 border-accent accent-accent"
              />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block break-words text-body font-semibold text-text-primary">
                {candidate.displayName}
                {isCurrent ? ' (Bạn)' : ''}
              </span>
              {autoSuggestedSingleMain && isCurrent && (
                <span className="mt-0.5 block text-caption text-text-secondary">
                  Gợi ý sẵn — bấm Lưu lịch nhắc để xác nhận
                </span>
              )}
            </span>
          </label>
        );
      })}
    </div>
  );
}

// Mục 2 theo Stitch b7168c81 & BR-039: render đúng 1 trong 3 nhánh người nhận (linked / <18 giám hộ / ≥18 chọn main).
export function PostSaveRecipientSection({
  profileId,
  currentAccountId,
  plan,
  candidates,
  selected,
  disabled,
  onToggle,
}: Props) {
  return (
    <section aria-labelledby="post-save-recipient-title" className="flex flex-col gap-3">
      <h3
        id="post-save-recipient-title"
        className="auth-heading text-heading-2 font-semibold text-text-primary"
      >
        Ai sẽ nhận thông báo nhắc?
      </h3>
      {plan.branch === 'linked' ? (
        <LinkedBranchNotice displayName={plan.linkedDisplayName} />
      ) : plan.branch === 'minor_guardian' ? (
        <MinorGuardianNotice profileId={profileId} />
      ) : (
        <AdultRecipientCheckboxes
          candidates={candidates}
          selected={selected}
          currentAccountId={currentAccountId}
          autoSuggestedSingleMain={plan.autoSuggestedSingleMain}
          disabled={disabled}
          onToggle={onToggle}
        />
      )}
    </section>
  );
}
