import { apiClient } from '@src/shared/api/apiClient';

/** Đọc trạng thái mở đăng ký công khai; fail-open (true) khi lỗi để không hiện cảnh báo giả. */
export async function fetchRegistrationOpen(signal?: AbortSignal): Promise<boolean> {
  try {
    const { data, response } = await apiClient.GET('/api/registration-switch', {
      signal: signal ?? null,
    });
    return response.ok ? (data?.registrationOpen ?? true) : true;
  } catch {
    return true;
  }
}
