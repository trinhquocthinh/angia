import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { RecipientNotice } from './RecipientNotice';

describe('RecipientNotice', () => {
  it('TC-863: gắn neo semantic aria-labelledby khớp với id tiêu đề và không dùng data-tour', () => {
    const html = renderToStaticMarkup(<RecipientNotice />);

    expect(html).toContain(
      '<section class="rounded-2xl bg-surface p-8" aria-labelledby="recipient-notice-title">',
    );
    expect(html).toContain('<h2 id="recipient-notice-title"');
    expect(html).toContain('Bạn là thành viên nhận nhắc thuốc');
    expect(html).not.toContain('data-tour');
    expect(html).not.toContain('profile-bento-card');
  });
});
