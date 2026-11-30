export type PushClayIconName =
  | 'push-bell-on'
  | 'push-bell-off'
  | 'push-shield'
  | 'push-info'
  | 'push-phone-lock'
  | 'push-browser'
  | 'push-server';

export function PushClayIcon({ name, size = 28 }: { name: PushClayIconName; size?: number }) {
  return (
    <img
      src={`/images/notifications/${name}.svg`}
      alt=""
      width={size}
      height={size}
      loading="lazy"
      decoding="async"
      aria-hidden="true"
      className="shrink-0 object-contain"
      style={{ width: size, height: size }}
    />
  );
}
