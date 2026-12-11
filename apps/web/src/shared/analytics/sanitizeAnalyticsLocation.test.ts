import { describe, expect, it } from 'vitest';
import { sanitizeAnalyticsLocation } from './sanitizeAnalyticsLocation';

describe('Làm sạch URL trước khi gửi Google Analytics', () => {
  it('thay đoạn UUID trong đường dẫn bằng :id và loại bỏ query chứa token nhạy cảm', () => {
    const result = sanitizeAnalyticsLocation({
      origin: 'https://angen.famizi.vn',
      pathname: '/profiles/550e8400-e29b-41d4-a716-446655440000/medications',
      search: '?token=secret-value&email=a@b.vn',
    });

    expect(result).toEqual({
      pagePath: '/profiles/:id/medications',
      pageLocation: 'https://angen.famizi.vn/profiles/:id/medications',
    });
  });

  it('giữ lại các tham số utm_* phục vụ đo kênh tiếp thị và bỏ tham số khác', () => {
    const result = sanitizeAnalyticsLocation({
      origin: 'https://angen.famizi.vn',
      pathname: '/register',
      search: '?utm_source=facebook&utm_campaign=launch&token=secret&foo=bar',
    });

    expect(result).toEqual({
      pagePath: '/register?utm_source=facebook&utm_campaign=launch',
      pageLocation: 'https://angen.famizi.vn/register?utm_source=facebook&utm_campaign=launch',
    });
  });

  it('không mang fragment hash chứa token lời mời sang Google Analytics', () => {
    const result = sanitizeAnalyticsLocation({
      origin: 'https://angen.famizi.vn',
      pathname: '/invite',
      search: '',
    });

    expect(result).toEqual({
      pagePath: '/invite',
      pageLocation: 'https://angen.famizi.vn/invite',
    });
  });

  it('giữ tách biệt các đường dẫn chuẩn GA4 /me/*, /profiles và ẩn UUID trên /profiles/:id/health', () => {
    const cases = [
      ['/me/week', '/me/week'],
      ['/me/medications', '/me/medications'],
      ['/me/health', '/me/health'],
      ['/profiles', '/profiles'],
      ['/profiles/550e8400-e29b-41d4-a716-446655440000/health', '/profiles/:id/health'],
    ] as const;
    for (const [pathname, expected] of cases) {
      expect(sanitizeAnalyticsLocation({ origin: 'https://angen.famizi.vn', pathname, search: '' })).toEqual({
        pagePath: expected,
        pageLocation: `https://angen.famizi.vn${expected}`,
      });
    }
  });
});
