import { describe, expect, it } from 'vitest';
import { isDevicePushActive } from './isDevicePushActive';

const ready = { enabled: true, publicKey: 'key', registered: true };

describe('Thiết bị đang nhận thông báo', () => {
  it('chỉ đúng khi máy chủ bật, thiết bị đã đăng ký và quyền đã cấp', () => {
    expect(isDevicePushActive(ready, 'granted')).toBe(true);
    expect(isDevicePushActive(ready, 'default')).toBe(false);
    expect(isDevicePushActive({ ...ready, registered: false }, 'granted')).toBe(false);
    expect(isDevicePushActive({ ...ready, enabled: false }, 'granted')).toBe(false);
    expect(isDevicePushActive(undefined, 'granted')).toBe(false);
  });
});
