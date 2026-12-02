import { describe, expect, it } from 'vitest';
import { buildLegalReaderHref, parseLegalFileParam, resolveLegalPdfHref } from './legalReaderPath';

describe('Đường dẫn văn bản pháp lý', () => {
  it.each([
    ['terms-v1-0.md', 'terms-v1-0.md'],
    ['/legal/terms-v1-0.md', 'terms-v1-0.md'],
    ['privacy-v1-0.md', 'privacy-v1-0.md'],
    ['/legal/terms-v0-2-draft.md', 'terms-v0-2-draft.md'],
    ['/legal/terms.md', 'terms.md'],
  ])('TC-752: chấp nhận tên tệp pháp lý hợp lệ %s -> %s', (input, expected) => {
    expect(parseLegalFileParam(input)).toBe(expected);
  });

  it.each([
    '',
    ' ',
    null,
    undefined,
    123,
    '../package.json',
    '/legal/../package.json',
    'terms..md',
    '/legal/sub/terms.md',
    'sub/terms.md',
    '//evil.example/terms.md',
    'http://evil.example/terms.md',
    'https://evil.example/terms.md',
    'javascript:alert(1)',
    'terms-v1-0.txt',
    'terms-v1-0.pdf',
    '.hidden.md',
    'TERMS-V1-0.md',
    '/legal/terms v1.md',
  ])('TC-752: từ chối tham số tệp pháp lý không hợp lệ %s', (input) => {
    expect(parseLegalFileParam(input)).toBeNull();
  });

  it('TC-752: đổi đường dẫn /legal/*.md sang /legal-view?file= và fallback an toàn', () => {
    expect(buildLegalReaderHref('/legal/terms-v1-0.md')).toBe('/legal-view?file=terms-v1-0.md');
    expect(buildLegalReaderHref('/legal/terms-v2.md')).toBe('/legal-view?file=terms-v2.md');
    expect(buildLegalReaderHref('privacy-v1-0.md')).toBe('/legal-view?file=privacy-v1-0.md');
    expect(buildLegalReaderHref('javascript:alert(1)')).toBe('/legal-view');
    expect(buildLegalReaderHref('/legal/../secret.md')).toBe('/legal-view');
  });

  it('TC-752: ánh xạ đúng tệp PDF tĩnh cho bản v1.0 và trả null với bản nháp', () => {
    expect(resolveLegalPdfHref('terms-v1-0.md')).toEqual({
      href: '/legal-pdf/terms-v1-0.pdf',
      downloadName: 'dieu-khoan-su-dung-an-gia-v1.0.pdf',
    });
    expect(resolveLegalPdfHref('privacy-v1-0.md')).toEqual({
      href: '/legal-pdf/privacy-v1-0.pdf',
      downloadName: 'chinh-sach-quyen-rieng-tu-an-gia-v1.0.pdf',
    });
    expect(resolveLegalPdfHref('privacy-v1-1.md')).toEqual({
      href: '/legal-pdf/privacy-v1-1.pdf',
      downloadName: 'chinh-sach-quyen-rieng-tu-an-gia-v1.1.pdf',
    });
    expect(resolveLegalPdfHref('terms-v0-2-draft.md')).toBeNull();
    expect(resolveLegalPdfHref('terms.md')).toBeNull();
    expect(resolveLegalPdfHref('toString')).toBeNull();
    expect(resolveLegalPdfHref('__proto__')).toBeNull();
  });
});
