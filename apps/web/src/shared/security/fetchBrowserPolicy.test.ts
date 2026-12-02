import { afterEach, expect, it, vi } from 'vitest';
import { fetchBrowserPolicy } from './fetchBrowserPolicy';

afterEach(() => vi.unstubAllGlobals());
it.each([true, false])('chỉ nhận boolean runtime đúng: %s', async (blockInspect) => {
  vi.stubGlobal('fetch', async () => Response.json({ blockInspect }));
  expect(await fetchBrowserPolicy()).toEqual({ blockInspect });
});
it.each([null, {}, { blockInspect: 'true' }, { blockInspect: 1 }])(
  'từ chối cấu hình sai hình dạng %j',
  async (body) => {
    vi.stubGlobal('fetch', async () => Response.json(body));
    await expect(fetchBrowserPolicy()).rejects.toThrow('Cấu hình trình duyệt không hợp lệ.');
  },
);
it('lỗi HTTP không sử dụng dữ liệu trả về', async () => {
  vi.stubGlobal('fetch', async () => Response.json({ blockInspect: true }, { status: 503 }));
  await expect(fetchBrowserPolicy()).rejects.toThrow('Không tải được cấu hình trình duyệt.');
});
