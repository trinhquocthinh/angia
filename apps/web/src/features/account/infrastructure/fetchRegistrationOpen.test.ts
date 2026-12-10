import { afterEach, describe, expect, it, vi } from 'vitest';
import { apiClient } from '@src/shared/api/apiClient';
import { fetchRegistrationOpen } from './fetchRegistrationOpen';

vi.mock('@src/shared/api/apiClient', () => ({ apiClient: { GET: vi.fn() } }));
const request = vi.mocked(apiClient.GET);

afterEach(() => vi.resetAllMocks());

describe('Đọc trạng thái mở đăng ký công khai', () => {
  it('TC-832: trả đúng registrationOpen khi API phản hồi 200', async () => {
    request.mockResolvedValue({
      response: new Response(null, { status: 200 }),
      data: { registrationOpen: false },
    });
    expect(await fetchRegistrationOpen()).toBe(false);
    expect(request).toHaveBeenCalledWith('/api/registration-switch', { signal: null });

    request.mockResolvedValue({
      response: new Response(null, { status: 200 }),
      data: { registrationOpen: true },
    });
    expect(await fetchRegistrationOpen()).toBe(true);
  });

  it('TC-832: fail-open trả true khi API lỗi 503 hoặc mất mạng', async () => {
    request.mockResolvedValue({ response: new Response(null, { status: 503 }) });
    expect(await fetchRegistrationOpen()).toBe(true);

    request.mockRejectedValue(new TypeError('fetch failed'));
    expect(await fetchRegistrationOpen()).toBe(true);
  });
});
