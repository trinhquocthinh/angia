import type { PushConfiguration } from './ports';

// Thiết bị này đang nhận thông báo: máy chủ bật push, đã đăng ký và trình duyệt đã cấp quyền.
export function isDevicePushActive(data: PushConfiguration | undefined, permission: string): boolean {
  return Boolean(data?.enabled && data.publicKey && data.registered) && permission === 'granted';
}
