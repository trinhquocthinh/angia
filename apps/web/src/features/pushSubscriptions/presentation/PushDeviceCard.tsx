import type { PushStateView } from '../application/describePushState';
import { PushClayIcon } from './PushClayIcon';
import { PushStatePill } from './PushStatePill';
import { PushToggle } from './PushToggle';

// Thẻ chính bản di động: công tắc phản ánh đăng ký thật; bật/tắt gọi cùng thao tác với các nút bên dưới.
export function PushDeviceCard({
  state,
  registered,
  canToggle,
  onToggle,
}: {
  state: PushStateView;
  registered: boolean;
  canToggle: boolean;
  onToggle(): void;
}) {
  return (
    <section className="push-bento-card p-5 lg:hidden">
      <div className="flex items-start gap-3.5">
        <span className="push-clay-emblem" aria-hidden="true">
          <PushClayIcon name={registered ? 'push-bell-on' : 'push-bell-off'} size={34} />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <h1 className="font-['Newsreader',Georgia,serif] text-heading-2 font-semibold text-accent">
              Thông báo trên thiết bị này
            </h1>
            <PushToggle checked={registered} disabled={!canToggle} onToggle={onToggle} />
          </div>
          <p className="mt-1.5 text-caption text-text-secondary">
            Bật nhận thông báo từ AN GEN. Màn hình khóa chỉ hiện{' '}
            <strong className="font-semibold text-text-primary">“Đến giờ dùng thuốc”</strong>. Chi tiết được
            xem sau khi đăng nhập và kiểm tra quyền.
          </p>
        </div>
      </div>
      <div className="mt-4 flex items-center justify-between gap-3 border-t border-border/45 pt-3.5">
        <span className="flex min-w-0 items-center gap-2 text-caption text-text-primary">
          <PushClayIcon name="push-shield" size={20} />
          <span className="truncate">
            {state.tone === 'active' ? 'Bảo mật bệnh án gia đình' : state.detail}
          </span>
        </span>
        <PushStatePill state={state} />
      </div>
    </section>
  );
}
