import { describe, expect, it } from 'vitest';
import { checkGa4CspHeader } from './checkGa4Csp.js';

describe('Kiểm tra header Content-Security-Policy cho Google Analytics 4', () => {
  it('đạt khi script-src, connect-src và img-src cho phép đủ nguồn GA4', () => {
    const header = [
      "default-src 'self'",
      "script-src 'self' https://www.googletagmanager.com",
      "connect-src 'self' https://www.google-analytics.com https://*.google-analytics.com https://*.analytics.google.com",
      "img-src 'self' data: https://www.google-analytics.com https://*.google-analytics.com",
    ].join('; ');

    expect(checkGa4CspHeader(header)).toEqual({ ok: true, missing: [] });
  });

  it('báo thiếu từng directive khi chưa mở CSP cho GA4', () => {
    const header = "default-src 'self'; script-src 'self'; connect-src 'self'; img-src 'self' data:";
    const result = checkGa4CspHeader(header);

    expect(result.ok).toBe(false);
    expect(result.missing).toEqual([
      'script-src thiếu https://www.googletagmanager.com',
      'connect-src thiếu https://www.google-analytics.com',
      'connect-src thiếu https://*.google-analytics.com',
      'connect-src thiếu https://*.analytics.google.com',
      'img-src thiếu https://www.google-analytics.com',
    ]);
  });

  it('coi là đạt nếu header CSP không đặt (trình duyệt không chặn) hoặc có fallback default-src phù hợp', () => {
    expect(checkGa4CspHeader(null)).toEqual({ ok: true, missing: [] });
    const broad = "default-src 'self' https:";
    expect(checkGa4CspHeader(broad)).toEqual({ ok: true, missing: [] });
  });
});
