import { useContext } from 'react';
import { TextSizeContext } from '@src/shared/accessibility/TextSizeContext';

// Công tắc bật nhanh chế độ Chữ lớn & Dễ đọc cho người lớn tuổi ngay trong menu tài khoản.
export function AccountMenuElderToggle() {
  const context = useContext(TextSizeContext);
  if (!context) return null;
  const active = context.largeText;
  return (
    <button
      type="button"
      role="switch"
      aria-checked={active}
      aria-label="Chế độ chữ to cho người lớn tuổi"
      onClick={() => context.setLargeText(!active)}
      className="flex min-h-12 w-full cursor-pointer items-center justify-between gap-3 rounded-2xl border border-border/45 bg-bg px-3.5 py-2.5 text-left transition-colors hover:bg-accent-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
    >
      <span className="min-w-0 flex-1">
        <strong className="block text-caption font-semibold text-text-primary">
          Chữ to · Người lớn tuổi
        </strong>
        <small className="block text-caption text-text-secondary">
          {active ? 'Đang bật: chữ lớn, ít chữ, nút to' : 'Bật để chữ to và ít bước hơn'}
        </small>
      </span>
      <span
        aria-hidden="true"
        className={`inline-flex shrink-0 items-center rounded-full px-3 py-1 text-caption font-bold ${
          active ? 'bg-accent text-on-accent' : 'bg-surface-container text-text-secondary'
        }`}
      >
        {active ? 'Bật' : 'Tắt'}
      </span>
    </button>
  );
}
