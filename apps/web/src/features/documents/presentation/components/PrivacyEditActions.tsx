import { AdminIcon } from '@src/features/family/presentation/components/AdminIcon';
import { PrivacyToolIcon } from './PrivacyToolIcon';

type Props = {
  preview: boolean;
  onNext: () => void;
  onCancel: () => void;
};

export function PrivacyEditActions({ preview, onNext, onCancel }: Props) {
  return (
    <div className="flex flex-col gap-3 border-t border-border/35 pt-4 lg:flex-row lg:items-center lg:justify-between lg:gap-6">
      <div className="flex shrink-0 flex-col-reverse gap-3 sm:flex-row sm:justify-end">
        <button
          type="button"
          onClick={onCancel}
          className="inline-flex min-h-btn items-center justify-center rounded-2xl bg-surface-container px-5 text-button-secondary font-semibold text-text-primary transition-colors hover:bg-accent-soft hover:text-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
        >
          Để sau
        </button>
        <button
          type="button"
          onClick={onNext}
          disabled={!preview}
          className="inline-flex min-h-btn items-center justify-center gap-2 rounded-2xl bg-accent px-5 text-button-primary font-semibold text-on-accent shadow-stitch-sm transition-colors enabled:cursor-pointer enabled:hover:bg-accent-hover disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
        >
          <PrivacyToolIcon name="eye" />
          Xem bản sẽ tải lên
        </button>
      </div>
      <p className="flex items-start gap-2 text-caption text-text-secondary lg:order-first">
        <span className="mt-0.5 text-accent">
          <AdminIcon name="shield" size={16} />
        </span>
        Kéo trên ảnh để cắt hoặc che. Xoay ảnh sẽ xóa các vùng đã vẽ. Ảnh chỉ nằm trên máy, AN GEN chỉ nhận
        bản đã che.
      </p>
    </div>
  );
}
