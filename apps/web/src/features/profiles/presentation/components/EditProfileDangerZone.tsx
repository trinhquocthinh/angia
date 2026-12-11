type Props = {
  busy: boolean;
  onDelete: () => void;
};

export function EditProfileDangerZone({ busy, onDelete }: Props) {
  return (
    <div className="mx-6 border-t border-border pt-4 pb-6 sm:mx-8 sm:pb-8">
      <h3 className="text-body font-semibold text-text-primary">Quản lý hồ sơ</h3>
      <p className="mt-1 text-caption text-text-secondary">
        Xóa vĩnh viễn hồ sơ và toàn bộ giấy tờ liên quan
      </p>
      <button
        type="button"
        disabled={busy}
        onClick={onDelete}
        className="mt-3 inline-flex min-h-btn cursor-pointer items-center justify-center rounded-full border border-danger/55 px-5 text-button-secondary font-semibold text-danger transition-colors hover:bg-danger-soft disabled:opacity-55"
      >
        Xóa hồ sơ…
      </button>
    </div>
  );
}
