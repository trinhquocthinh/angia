import type { PushConfiguration } from '../application/ports';
import type { NotificationPermissionState } from '../infrastructure/getNotificationPermission';
import { PushClayIcon, type PushClayIconName } from './PushClayIcon';

const permissionText: Record<NotificationPermissionState, string> = {
  granted: 'Đã cấp quyền',
  denied: 'Đã chặn — mở cài đặt trình duyệt để cho phép',
  default: 'Chưa hỏi quyền',
  unsupported: 'Trình duyệt không hỗ trợ',
};

function buildDeviceRows(
  supported: boolean,
  permission: NotificationPermissionState,
  data: PushConfiguration | undefined,
): { icon: PushClayIconName; label: string; value: string; ok: boolean }[] {
  const registered = Boolean(data?.registered);
  return [
    {
      icon: 'push-browser',
      label: 'Trình duyệt hiện tại',
      value: supported ? 'Hỗ trợ Web Push' : 'Chưa hỗ trợ',
      ok: supported,
    },
    {
      icon: 'push-shield',
      label: 'Quyền thông báo hệ điều hành',
      value: permissionText[permission],
      ok: permission === 'granted',
    },
    {
      icon: 'push-server',
      label: 'Máy chủ thông báo',
      value: data ? (data.enabled && data.publicKey ? 'Đang bật' : 'Chưa bật') : '—',
      ok: Boolean(data?.enabled && data.publicKey),
    },
    {
      icon: registered ? 'push-bell-on' : 'push-bell-off',
      label: 'Đăng ký trên thiết bị này',
      value: data ? (registered ? 'Đã đăng ký' : 'Chưa đăng ký') : '—',
      ok: registered,
    },
  ];
}

// Thông số thật của thiết bị: hỗ trợ Web Push, quyền hệ điều hành và trạng thái đăng ký trên máy chủ.
export function PushDeviceDetails({
  supported,
  permission,
  data,
}: {
  supported: boolean;
  permission: NotificationPermissionState;
  data: PushConfiguration | undefined;
}) {
  const rows = buildDeviceRows(supported, permission, data);
  return (
    <section className="push-bento-card p-6">
      <h2 className="mb-3 font-['Newsreader',Georgia,serif] text-button-primary font-semibold text-accent">
        Thông số thiết bị
      </h2>
      <dl className="divide-y divide-border/35">
        {rows.map((row) => (
          <div key={row.label} className="flex items-center gap-3 py-3 first:pt-1 last:pb-1">
            <span className="push-clay-tile" aria-hidden="true">
              <PushClayIcon name={row.icon} size={24} />
            </span>
            <div className="min-w-0 flex-1">
              <dt className="text-caption font-medium text-text-primary">{row.label}</dt>
              <dd className={`text-caption font-semibold ${row.ok ? 'text-accent' : 'text-text-secondary'}`}>
                {row.value}
              </dd>
            </div>
            <span
              aria-hidden="true"
              className={`h-2.5 w-2.5 shrink-0 rounded-full ${
                row.ok ? 'bg-secondary ring-4 ring-secondary/18' : 'bg-border'
              }`}
            />
          </div>
        ))}
      </dl>
    </section>
  );
}
