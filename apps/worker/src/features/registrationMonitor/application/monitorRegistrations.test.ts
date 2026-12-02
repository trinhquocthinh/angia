import { expect, it, vi } from 'vitest';
import { monitorRegistrations } from './monitorRegistrations.js';

function fixture(count = 0) {
  return {
    repository: {
      cleanup: vi.fn(async () => ({ events: 1, proofs: 2 })),
      countRecent: vi.fn(async () => count),
    },
    notifier: { push: vi.fn(async () => undefined) },
  };
}
it.each([0, 19, 20, 21])('đếm %i đăng ký và chuyển trạng thái đúng ngưỡng 20', async (count) => {
  const deps = fixture(count);
  await monitorRegistrations(deps);
  expect(deps.notifier.push).toHaveBeenCalledWith(count < 20 ? 'up' : 'down');
  expect(deps.repository.cleanup).toHaveBeenCalledOnce();
});
it('vẫn dọn dữ liệu khi chưa cấu hình thông báo', async () => {
  const { repository } = fixture();
  await monitorRegistrations({ repository });
  expect(repository.cleanup).toHaveBeenCalledOnce();
  expect(repository.countRecent).not.toHaveBeenCalled();
});
it('không gửi up khi truy vấn lỗi và che nội dung lỗi', async () => {
  const deps = fixture();
  deps.repository.countRecent.mockRejectedValue(new Error('secret-db'));
  await expect(monitorRegistrations(deps)).rejects.toThrow('registration_monitor_failed');
  expect(deps.notifier.push).not.toHaveBeenCalled();
});
it('dọn dữ liệu trước và che lỗi gửi thông báo', async () => {
  const deps = fixture();
  deps.notifier.push.mockRejectedValue(new Error('https://kuma/api/push/secret'));
  await expect(monitorRegistrations(deps)).rejects.toThrow(/^registration_monitor_failed$/);
  expect(deps.repository.cleanup).toHaveBeenCalledOnce();
});

it.each([NaN, -1, 1.5])('không gửi up nếu số đếm không hợp lệ %s', async (count) => {
  const deps = fixture(count);
  await expect(monitorRegistrations(deps)).rejects.toThrow('registration_monitor_failed');
  expect(deps.notifier.push).not.toHaveBeenCalled();
});
