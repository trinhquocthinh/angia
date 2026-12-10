import { Link } from '@tanstack/react-router';
import { AdminIcon } from '@src/features/family/presentation/components/AdminIcon';

type Props = {
  profileId: string;
  displayName: string;
  onDone: () => void;
};

// Trạng thái đã bật lịch nhắc thành công theo Stitch b7168c81.
export function PostSaveReminderSavedView({ profileId, displayName, onDone }: Props) {
  return (
    <div className="flex flex-1 flex-col gap-5 px-5 py-6 sm:px-6">
      <div
        role="status"
        className="flex items-center gap-3 rounded-2xl border border-accent/35 bg-accent-soft p-4 text-body font-semibold text-text-primary"
      >
        <span className="shrink-0 text-accent" aria-hidden="true">
          <AdminIcon name="check_circle" size={24} />
        </span>
        <p className="min-w-0 break-words">Đã bật lịch nhắc cho {displayName}.</p>
      </div>
      <div className="mt-auto flex flex-col gap-2.5 pt-2">
        <button
          type="button"
          data-autofocus=""
          onClick={onDone}
          className="inline-flex min-h-14 w-full cursor-pointer items-center justify-center rounded-2xl bg-accent px-5 text-button-primary font-semibold text-on-accent shadow-stitch-sm transition-colors hover:bg-accent-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
        >
          Xong
        </button>
        <Link
          to="/profiles/$profileId/reminders"
          params={{ profileId }}
          className="inline-flex min-h-12 w-full items-center justify-center rounded-2xl px-4 text-button-secondary font-semibold text-accent underline underline-offset-4 hover:bg-accent-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
        >
          Xem cài đặt nhắc thuốc đầy đủ
        </Link>
      </div>
    </div>
  );
}
