import type { ProfileGuardian } from '../../application/guardianPorts';
import { ProfileGuardiansCard } from './ProfileGuardiansCard';

export function GuardiansSectionContent(props: {
  profileName: string;
  guardians: ProfileGuardian[];
  isPending: boolean;
  errorMessage: string | null;
  onRetry: () => void;
  onOpenAdd: () => void;
  onOpenRemoveSelf: () => void;
}) {
  if (props.isPending) {
    return (
      <div role="status" className="flex min-h-[240px] flex-col gap-3">
        <p className="sr-only">Đang tải người giám hộ…</p>
        {[0, 1].map((key) => (
          <div key={key} className="profile-bento-card flex flex-col gap-2.5 p-5" aria-hidden="true">
            <div className="h-5 w-44 max-w-full animate-pulse rounded-lg bg-surface-container motion-reduce:animate-none" />
            <div className="h-12 w-full animate-pulse rounded-2xl bg-surface-container motion-reduce:animate-none" />
          </div>
        ))}
      </div>
    );
  }
  if (props.errorMessage) {
    return (
      <p role="alert" className="rounded-xl bg-surface p-6 text-body">
        {props.errorMessage}{' '}
        <button type="button" className="font-semibold text-accent underline" onClick={props.onRetry}>
          Thử lại
        </button>
      </p>
    );
  }
  return (
    <ProfileGuardiansCard
      profileName={props.profileName}
      guardians={props.guardians}
      onOpenAdd={props.onOpenAdd}
      onOpenRemoveSelf={props.onOpenRemoveSelf}
    />
  );
}
