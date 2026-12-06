import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SeasonalLogoHat } from './SeasonalLogoHat';

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('Mũ Noel đặt trên góc logo SeasonalLogoHat', () => {
  it('hiển thị ảnh mũ Noel đặt tuyệt đối ở góc trên phải và ẩn khỏi trình đọc màn hình', () => {
    const html = renderToStaticMarkup(<SeasonalLogoHat active />);

    expect(html).toContain('src="/images/seasonal/noel/logo-hat.svg"');
    expect(html).toContain('alt=""');
    expect(html).toContain('aria-hidden="true"');
    expect(html).toContain('absolute');
    expect(html).toContain('pointer-events-none');
  });

  it('không render khi tắt hoặc ngoài mùa Noel', () => {
    expect(renderToStaticMarkup(<SeasonalLogoHat active={false} />)).toBe('');

    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-07-01T10:00:00+07:00'));
    vi.stubGlobal('window', { location: { search: '' } });
    expect(renderToStaticMarkup(<SeasonalLogoHat />)).toBe('');
  });
});
