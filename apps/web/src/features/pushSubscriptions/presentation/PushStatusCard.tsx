import type { PushStateView } from '../application/describePushState';
import { PushClayIcon } from './PushClayIcon';
import { PushIcon } from './PushIcon';
import { PushStatePill } from './PushStatePill';

// Thẻ trạng thái bản desktop: nhãn trạng thái thật + làm mới cấu hình từ máy chủ.
export function PushStatusCard({
  state,
  refreshing,
  onRefresh,
}: {
  state: PushStateView;
  refreshing: boolean;
  onRefresh(): void;
}) {
  return (
    <div className="push-bento-card flex items-center gap-4 p-5">
      <span className="push-clay-emblem" aria-hidden="true">
        <PushClayIcon name={state.tone === 'active' ? 'push-bell-on' : 'push-bell-off'} size={34} />
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <p className="font-['Newsreader',Georgia,serif] text-button-primary font-semibold text-accent">
            Trạng thái thiết bị
          </p>
          <PushStatePill state={state} />
        </div>
        <p className="mt-1 text-caption text-text-secondary">{state.detail}</p>
      </div>
      <button
        type="button"
        onClick={onRefresh}
        disabled={refreshing}
        className="inline-flex min-h-11 shrink-0 cursor-pointer items-center gap-1.5 rounded-2xl border border-border/45 bg-bg px-3.5 text-caption font-semibold text-accent transition-colors hover:bg-accent-soft disabled:opacity-55 focus-visible:outline-2 focus-visible:outline-focus"
      >
        <PushIcon name="refresh" size={16} /> Làm mới
      </button>
    </div>
  );
}
