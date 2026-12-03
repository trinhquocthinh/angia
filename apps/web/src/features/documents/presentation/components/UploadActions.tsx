import { Link } from '@tanstack/react-router';
import { DocumentIcon } from './DocumentIcon';

type UploadActionsProps = {
  summary: { needsRedaction: number; ready: number; total: number; done: number; active: number };
  profileChosen: boolean;
  selectedProfileName?: string | null | undefined;
  onPickProfile?: (() => void) | undefined;
  onSubmit: () => void;
};

function uploadActionCopy(
  summary: UploadActionsProps['summary'],
  profileChosen: boolean,
  canPromptProfile: boolean,
) {
  const sending = summary.active > 0;
  const unredacted = summary.needsRedaction;
  const needsProfilePrompt = !sending && unredacted === 0 && summary.ready > 0 && !profileChosen;
  const label = sending
    ? `Đang gửi ${summary.done}/${summary.total}`
    : needsProfilePrompt && canPromptProfile
      ? `Chọn hồ sơ để gửi (${summary.ready} ảnh)`
      : summary.ready > 0
        ? `Xong — gửi ${summary.ready} ảnh, đến Chờ duyệt`
        : 'Xong — gửi ảnh';
  const hint = sending
    ? 'Giữ trang này mở cho tới khi gửi xong.'
    : unredacted > 0
      ? `Còn ${unredacted} ảnh chưa che. Che xong mọi ảnh rồi bấm Xong.`
      : needsProfilePrompt
        ? canPromptProfile
          ? 'Chưa chọn người nhận. Bấm nút bên cạnh để chọn hồ sơ và gửi ngay.'
          : 'Chọn hồ sơ ở mục “Của ai?” trước khi gửi.'
        : 'Ảnh chỉ được gửi khi bấm “Xong”; trước đó bạn có thể bỏ bớt ảnh.';
  return { sending, unredacted, needsProfilePrompt, label, hint };
}

function UploadActionStatus({
  sending,
  selectedProfileName,
  needsProfilePrompt,
  hint,
}: {
  sending: boolean;
  selectedProfileName: string | null;
  needsProfilePrompt: boolean;
  hint: string;
}) {
  return (
    <div className="flex w-full min-w-0 items-center gap-3 sm:flex-1">
      <span className="doc-clay-tile-sm max-sm:hidden" aria-hidden="true">
        <img
          src="/images/documents/doc-privacy-shield.svg"
          alt=""
          width={24}
          height={24}
          loading="lazy"
          aria-hidden="true"
        />
      </span>
      <div className="min-w-0 flex-1">
        <p className="flex flex-wrap items-center gap-2 text-body font-semibold text-text-primary">
          <span className="max-sm:hidden">
            {sending ? 'Đang gửi ảnh' : 'Ảnh được che và nén trên máy rồi gửi cùng một lô'}
          </span>
          {selectedProfileName && (
            <span className="rounded-full bg-accent-soft px-2.5 py-0.5 text-caption font-semibold text-accent">
              Gửi cho: {selectedProfileName}
            </span>
          )}
        </p>
        <p
          className={`text-caption ${needsProfilePrompt ? 'font-semibold text-danger' : 'text-text-secondary'}`}
          aria-live="polite"
        >
          {hint}
        </p>
      </div>
    </div>
  );
}

function UploadActionIcon({ sending }: { sending: boolean }) {
  if (sending) {
    return (
      <span
        aria-hidden="true"
        className="h-4 w-4 animate-spin rounded-full border-2 border-on-accent/30 border-t-on-accent motion-reduce:animate-none"
      />
    );
  }
  return (
    <span className="transition-[translate] duration-200 ease-out group-enabled:group-hover:translate-x-0.5 motion-reduce:transition-none motion-reduce:group-enabled:group-hover:translate-x-0">
      <DocumentIcon name="arrow" size={18} />
    </span>
  );
}

// Thanh hành động dính đáy: ảnh chỉ rời trình duyệt khi bấm "Xong"; nếu quên chọn hồ sơ thì mở chọn nhanh ngay tại chỗ.
export function UploadActions({
  summary,
  profileChosen,
  selectedProfileName = null,
  onPickProfile,
  onSubmit,
}: UploadActionsProps) {
  const canPromptProfile = Boolean(onPickProfile);
  const { sending, unredacted, needsProfilePrompt, label, hint } = uploadActionCopy(
    summary,
    profileChosen,
    canPromptProfile,
  );
  const disabled =
    sending || unredacted > 0 || summary.ready === 0 || (needsProfilePrompt && !canPromptProfile);
  const dockClass =
    summary.total > 0
      ? 'doc-submit-dock sticky bottom-[calc(84px+env(safe-area-inset-bottom,0px))] z-20 md:bottom-4'
      : 'doc-bento-card';
  return (
    <div
      className={`${dockClass} flex flex-col items-center justify-between gap-3 p-3.5 sm:flex-row sm:gap-4 sm:p-4`}
    >
      <UploadActionStatus
        sending={sending}
        selectedProfileName={selectedProfileName}
        needsProfilePrompt={needsProfilePrompt}
        hint={hint}
      />
      <div className="flex w-full flex-row items-center gap-2.5 sm:w-auto sm:shrink-0">
        <Link
          to="/"
          className="flex min-h-btn shrink-0 items-center justify-center whitespace-nowrap rounded-2xl bg-surface-container px-4 text-button-secondary font-semibold text-text-secondary transition-colors hover:bg-accent-soft hover:text-accent motion-reduce:transition-none sm:px-5"
        >
          Hủy bỏ
        </Link>
        <button
          type="button"
          disabled={disabled}
          onClick={() => (needsProfilePrompt && onPickProfile ? onPickProfile() : onSubmit())}
          className="group flex min-h-btn flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-2xl bg-accent px-5 text-button-primary font-semibold text-on-accent shadow-stitch-sm transition-[background-color,box-shadow,opacity,scale] duration-200 enabled:hover:bg-accent-hover enabled:hover:shadow-stitch-md enabled:active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-55 motion-reduce:transition-none motion-reduce:enabled:active:scale-100 sm:flex-initial sm:px-6"
        >
          {label} <UploadActionIcon sending={sending} />
        </button>
      </div>
    </div>
  );
}
