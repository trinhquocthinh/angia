import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SNOWFLAKE_COUNT, Snowfall } from './Snowfall';

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('Hiệu ứng tuyết rơi Snowfall', () => {
  it('hiển thị lớp phủ aria-hidden cùng đúng số bông tuyết và biến CSS khi bật', () => {
    const html = renderToStaticMarkup(<Snowfall active />);

    expect(html).toMatch(/^<div[^>]*class="seasonal-snowfall"[^>]*aria-hidden="true"/);
    expect(html.match(/class="seasonal-snowflake"/g)).toHaveLength(SNOWFLAKE_COUNT);
    expect(SNOWFLAKE_COUNT).toBeGreaterThanOrEqual(18);
    expect(SNOWFLAKE_COUNT).toBeLessThanOrEqual(24);
    expect(html).toContain('--snow-x:');
    expect(html).toContain('--snow-duration:');
    expect(html).toContain('--snow-opacity:');
  });

  it('không render phần tử nào khi tắt', () => {
    expect(renderToStaticMarkup(<Snowfall active={false} />)).toBe('');
  });

  it('tự động bật trong mùa Noel và tắt ngoài mùa khi không truyền prop active', () => {
    vi.useFakeTimers();
    vi.stubGlobal('window', { location: { search: '' } });

    vi.setSystemTime(new Date('2026-12-20T10:00:00+07:00'));
    const activeHtml = renderToStaticMarkup(<Snowfall />);
    expect(activeHtml.match(/class="seasonal-snowflake"/g)).toHaveLength(SNOWFLAKE_COUNT);

    vi.setSystemTime(new Date('2026-08-10T10:00:00+07:00'));
    expect(renderToStaticMarkup(<Snowfall />)).toBe('');
  });
});
