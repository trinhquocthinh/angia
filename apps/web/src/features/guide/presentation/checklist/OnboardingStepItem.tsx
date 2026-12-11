import { Link } from '@tanstack/react-router';
import { AdminIcon } from '@src/features/family/presentation/components/AdminIcon';
import type { ProfileListItem } from '@src/features/profiles/application/ports';
import type { OnboardingChecklistStep } from '../../domain/buildOnboardingSteps';

type Props = {
  step: OnboardingChecklistStep;
  current: boolean;
  unlinkedProfile: ProfileListItem | null;
  firstConfirmed: ProfileListItem | null;
  onLinkProfile: (profile: ProfileListItem) => void;
  onSkipLink: () => void;
};

const primaryActionClass =
  'inline-flex min-h-btn cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-accent px-4 text-button-primary font-semibold text-on-accent hover:bg-accent-hover';
const secondaryActionClass =
  'inline-flex min-h-btn cursor-pointer items-center justify-center rounded-xl border border-border bg-surface px-4 text-button-secondary font-semibold text-text-secondary hover:bg-accent-soft hover:text-accent';

function StepActions({
  step,
  unlinkedProfile,
  firstConfirmed,
  onLinkProfile,
  onSkipLink,
}: Omit<Props, 'current'>) {
  if (step.id === 'add-member') {
    return (
      <Link to="/profiles/new" className={primaryActionClass}>
        <AdminIcon name="person_add" size={18} />
        Thêm thành viên
      </Link>
    );
  }
  if (step.id === 'link-account') {
    return (
      <div className="flex flex-wrap items-center gap-2">
        {unlinkedProfile && (
          <button type="button" onClick={() => onLinkProfile(unlinkedProfile)} className={primaryActionClass}>
            Liên kết cho {unlinkedProfile.displayName}
          </button>
        )}
        <button type="button" onClick={onSkipLink} className={secondaryActionClass}>
          Bỏ qua (tự quản lý hộ)
        </button>
      </div>
    );
  }
  if (step.id === 'first-prescription') {
    return (
      <div className="flex flex-wrap items-center gap-2">
        <Link
          to="/upload"
          search={{ ...(firstConfirmed ? { profileId: firstConfirmed.id } : {}), type: 'prescription' }}
          className={primaryActionClass}
        >
          Chụp / tải đơn thuốc
        </Link>
        {firstConfirmed && (
          <Link
            to="/profiles/$profileId/manual"
            params={{ profileId: firstConfirmed.id }}
            search={{ type: 'prescription' }}
            className={secondaryActionClass}
          >
            Nhập tay
          </Link>
        )}
      </div>
    );
  }
  return null;
}

export function OnboardingStepItem({
  step,
  current,
  unlinkedProfile,
  firstConfirmed,
  onLinkProfile,
  onSkipLink,
}: Props) {
  const tone = current
    ? 'border-accent/45 bg-accent-soft/55'
    : step.done
      ? 'border-border bg-bg/60 opacity-80'
      : 'border-border bg-bg';
  const badgeTone = step.done
    ? 'bg-accent text-on-accent'
    : current
      ? 'bg-accent-soft text-accent ring-2 ring-accent/35'
      : 'bg-surface-container text-text-secondary';
  return (
    <li className={`flex flex-col gap-3 rounded-2xl border p-3.5 transition-colors ${tone}`}>
      <div className="flex items-start gap-3">
        <span
          aria-hidden="true"
          className={`mt-0.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-caption font-bold ${badgeTone}`}
        >
          {step.done ? <AdminIcon name="check_circle" size={16} /> : step.order}
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3
              className={`text-body font-semibold ${step.done ? 'text-text-secondary line-through' : 'text-text-primary'}`}
            >
              {step.title}
            </h3>
            {step.optional && !step.done && (
              <span className="rounded-full bg-surface-container px-2 py-0.5 text-caption font-medium text-text-secondary">
                Tùy chọn
              </span>
            )}
          </div>
          {!step.done && <p className="mt-0.5 text-caption text-text-secondary">{step.description}</p>}
        </div>
      </div>
      {current && (
        <div className="pl-10">
          <StepActions
            step={step}
            unlinkedProfile={unlinkedProfile}
            firstConfirmed={firstConfirmed}
            onLinkProfile={onLinkProfile}
            onSkipLink={onSkipLink}
          />
        </div>
      )}
    </li>
  );
}
