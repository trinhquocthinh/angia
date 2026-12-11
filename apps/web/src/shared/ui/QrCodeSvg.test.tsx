import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { QrCodeSvg } from './QrCodeSvg';

describe('SPEC-040 — QrCodeSvg thuần React từ uqr không gọi mạng ngoài', () => {
  it('render SVG với path hợp lệ và nhãn truy cập', () => {
    const html = renderToStaticMarkup(
      <QrCodeSvg value="https://angen.vn/link-invite#token=v1.sample" label="Mã QR mời Mẹ" />,
    );
    expect(html).toContain('<svg');
    expect(html).toContain('role="img"');
    expect(html).toContain('aria-label="Mã QR mời Mẹ"');
    expect(html).toContain('<path');
    expect(html).not.toContain('http://');
    expect(html).not.toContain('https://');
  });
});
