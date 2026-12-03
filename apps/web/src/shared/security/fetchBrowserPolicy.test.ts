import { afterEach, expect, it, vi } from 'vitest';
import { fetchBrowserPolicy } from './fetchBrowserPolicy';

afterEach(() => vi.unstubAllGlobals());
it.each([
  { payload: { blockInspect: true }, expected: { blockInspect: true, gaMeasurementId: null } },
  {
    payload: { blockInspect: false, gaMeasurementId: null },
    expected: { blockInspect: false, gaMeasurementId: null },
  },
  {
    payload: { blockInspect: true, gaMeasurementId: 'G-ABCD1234EF' },
    expected: { blockInspect: true, gaMeasurementId: 'G-ABCD1234EF' },
  },
])('nhận đúng cấu hình runtime: %j', async ({ payload, expected }) => {
  vi.stubGlobal('fetch', async () => Response.json(payload));
  expect(await fetchBrowserPolicy()).toEqual(expected);
});
it.each([
  null,
  {},
  { blockInspect: 'true' },
  { blockInspect: 1 },
  { blockInspect: true, gaMeasurementId: 'UA-12345' },
  { blockInspect: true, gaMeasurementId: 123 },
])('từ chối cấu hình sai hình dạng %j', async (body) => {
  vi.stubGlobal('fetch', async () => Response.json(body));
  await expect(fetchBrowserPolicy()).rejects.toThrow('Cấu hình trình duyệt không hợp lệ.');
});
it('lỗi HTTP không sử dụng dữ liệu trả về', async () => {
  vi.stubGlobal('fetch', async () => Response.json({ blockInspect: true }, { status: 503 }));
  await expect(fetchBrowserPolicy()).rejects.toThrow('Không tải được cấu hình trình duyệt.');
});
