import { PushIcon } from './PushIcon';

interface Props {
  busy: boolean;
  supported: boolean;
  enabled: boolean;
  registered: boolean;
  loaded: boolean;
  onEnable(): void;
  onTest(): void;
  onDisable(): void;
}
const base =
  'inline-flex cursor-pointer items-center justify-center gap-2 rounded-2xl px-5 text-button-secondary font-semibold transition-colors disabled:cursor-default disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-focus';
// Di động: xếp dọc toàn chiều ngang; desktop: một hàng (chính · phụ · nhẹ).
export function PushActionButtons(props: Props) {
  return (
    <div className="flex flex-col gap-2.5 lg:flex-row lg:flex-wrap lg:items-stretch lg:gap-3">
      <button
        type="button"
        className={`${base} min-h-12 bg-accent text-on-accent shadow-stitch-sm hover:bg-accent-hover`}
        disabled={props.busy || !props.supported || !props.enabled || props.registered}
        onClick={props.onEnable}
      >
        <PushIcon name="bell" size={18} /> Bật thông báo
      </button>
      <button
        type="button"
        className={`${base} min-h-12 border border-border bg-surface text-accent shadow-2xs hover:bg-accent-soft`}
        disabled={props.busy || !props.enabled || !props.registered}
        onClick={props.onTest}
      >
        <PushIcon name="send" size={18} /> Gửi thông báo thử
      </button>
      <button
        type="button"
        className={`${base} min-h-11 font-medium text-text-secondary hover:bg-danger-soft/50 hover:text-danger lg:min-h-12`}
        disabled={props.busy || !props.loaded || !props.supported || !props.registered}
        onClick={props.onDisable}
      >
        <PushIcon name="bellOff" size={18} /> Tắt thông báo trên thiết bị này
      </button>
    </div>
  );
}
