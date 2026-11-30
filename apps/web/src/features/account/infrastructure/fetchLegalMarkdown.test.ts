import { afterEach, expect, it, vi } from 'vitest';
import { fetchLegalMarkdown } from './fetchLegalMarkdown';

afterEach(() => {
  vi.unstubAllGlobals();
});

it('TC-752: tải văn bản Markdown với credentials omit, Accept text/plain và kiểm content-type', async () => {
  const mockFetch = vi.fn().mockResolvedValue(
    new Response('# ĐIỀU KHOẢN SỬ DỤNG AN GIA', {
      status: 200,
      headers: { 'content-type': 'text/plain; charset=utf-8' },
    }),
  );
  vi.stubGlobal('fetch', mockFetch);

  const result = await fetchLegalMarkdown('terms-v1-0.md');
  expect(result).toEqual({ ok: true, data: '# ĐIỀU KHOẢN SỬ DỤNG AN GIA' });
  expect(mockFetch).toHaveBeenCalledWith('/legal/terms-v1-0.md', {
    credentials: 'omit',
    headers: { Accept: 'text/plain' },
  });
});

it('TC-752: từ chối phản hồi HTML fallback SPA dù mã HTTP là 200', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn().mockResolvedValue(
      new Response('<!doctype html><html></html>', {
        status: 200,
        headers: { 'content-type': 'text/html; charset=utf-8' },
      }),
    ),
  );

  expect(await fetchLegalMarkdown('missing.md')).toEqual({ ok: false, code: 'UNKNOWN', status: 200 });
});

it('TC-752: trả ERR_NOT_FOUND khi máy chủ báo 404 và NETWORK khi mất mạng', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('', { status: 404 })));
  expect(await fetchLegalMarkdown('missing.md')).toEqual({ ok: false, code: 'ERR_NOT_FOUND', status: 404 });

  vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));
  expect(await fetchLegalMarkdown('terms-v1-0.md')).toEqual({ ok: false, code: 'NETWORK' });
});

it('TC-752: từ chối tên tệp không hợp lệ trước khi gọi fetch', async () => {
  const mockFetch = vi.fn();
  vi.stubGlobal('fetch', mockFetch);

  expect(await fetchLegalMarkdown('../secret.md')).toEqual({
    ok: false,
    code: 'ERR_NOT_FOUND',
    status: 400,
  });
  expect(mockFetch).not.toHaveBeenCalled();
});
