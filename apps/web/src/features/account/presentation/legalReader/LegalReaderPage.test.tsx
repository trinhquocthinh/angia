import type { ComponentProps } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, expect, it, vi } from 'vitest';
import { parseLegalMarkdown } from '../../domain/parseLegalMarkdown';
import type { LegalReaderState } from '../../application/useLegalDocumentReader';
import { LegalReaderPage } from './LegalReaderPage';

const mocked = vi.hoisted(() => ({
  search: { file: 'terms-v1-0.md' } as Record<string, unknown>,
  reader: {
    status: 'ready',
    file: 'terms-v1-0.md',
    document: null,
    pdf: {
      href: '/legal-pdf/terms-v1-0.pdf',
      downloadName: 'dieu-khoan-su-dung-an-gia-v1.0.pdf',
    },
    switchLinks: { termsFile: 'terms-v1-0.md', privacyFile: 'privacy-v1-0.md' },
    errorMessage: null,
    retry: vi.fn(),
  } as LegalReaderState,
}));

vi.mock('@tanstack/react-router', () => ({
  useSearch: () => mocked.search,
  Link: ({ to, search, ...props }: ComponentProps<'a'> & { to: string; search?: { file?: string } }) => (
    <a {...props} href={search?.file ? `${to}?file=${search.file}` : to} />
  ),
}));

vi.mock('../../application/useLegalDocumentReader', () => ({
  useLegalDocumentReader: () => mocked.reader,
}));

afterEach(() => {
  mocked.reader.retry = vi.fn();
});

it('TC-752: hiển thị đầy đủ tiêu đề, bảng, liên kết email, nút PDF và không lồng thẻ main hay chèn HTML thô', () => {
  mocked.reader = {
    ...mocked.reader,
    status: 'ready',
    document: parseLegalMarkdown(
      [
        '# ĐIỀU KHOẢN SỬ DỤNG AN GIA',
        '',
        'Phiên bản: 1.0',
        'Ngày có hiệu lực: 30-11-2026',
        '',
        'Liên hệ <koolmaster1408@gmail.com> và giữ nguyên <script>alert(1)</script>.',
        '',
        '## 1. Bảng minh hoạ',
        '',
        '| Mục đích | Dữ liệu |',
        '| --- | --- |',
        '| Bảo vệ | **Tài khoản** |',
      ].join('\n'),
    ),
  };

  const html = renderToStaticMarkup(<LegalReaderPage />);
  expect(html).not.toContain('<main');
  expect(html).toContain('<h1 class="legal-reader-title">ĐIỀU KHOẢN SỬ DỤNG AN GIA</h1>');
  expect(html).toContain('href="/legal-pdf/terms-v1-0.pdf"');
  expect(html).toContain('download="dieu-khoan-su-dung-an-gia-v1.0.pdf"');
  expect(html).toContain('href="/legal/terms-v1-0.md"');
  expect(html).toContain('href="mailto:koolmaster1408@gmail.com"');
  expect(html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
  expect(html).not.toContain('<script>');
  expect(html).toContain('<table');
  expect(html).toContain('<strong>Tài khoản</strong>');
});
