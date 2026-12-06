import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SeasonalTabSnowCap } from './SeasonalTabSnowCap';

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('Mũ tuyết trên tab đang chọn SeasonalTabSnowCap', () => {
  it('không render khi tắt hoặc ngoài mùa Noel', () => {
    expect(renderToStaticMarkup(<SeasonalTabSnowCap active={false} />)).toBe('');

    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-07-01T10:00:00+07:00'));
    vi.stubGlobal('window', { location: { search: '' } });
    expect(renderToStaticMarkup(<SeasonalTabSnowCap />)).toBe('');
  });

  it('render lớp mũ tuyết aria-hidden khi bật mùa Noel', () => {
    const html = renderToStaticMarkup(<SeasonalTabSnowCap active />);

    expect(html).toContain('seasonal-tab-snow-cap');
    expect(html).toContain('aria-hidden="true"');
    expect(html).toContain('seasonal-tab-drift');
    expect(html).toContain('seasonal-frost-star');
  });
});
