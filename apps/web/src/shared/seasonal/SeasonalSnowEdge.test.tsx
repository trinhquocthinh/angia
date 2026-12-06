import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { prerender } from 'react-dom/static';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SeasonalSnowEdge } from './SeasonalSnowEdge';
import { SeasonalSnowEdgeContent } from './SeasonalSnowEdgeContent';

// Chờ phần tải sau (lazy) render xong rồi mới lấy HTML.
async function renderLazy(node: ReactNode): Promise<string> {
  const { prelude } = await prerender(node);
  return new Response(prelude).text();
}

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('Viền tuyết đọng và tuyết rơi xanh băng SeasonalSnowEdge', () => {
  it('không render khi tắt hoặc ngoài mùa Noel', () => {
    expect(renderToStaticMarkup(<SeasonalSnowEdge variant="header" active={false} />)).toBe('');
    expect(renderToStaticMarkup(<SeasonalSnowEdge variant="bottom-nav" active={false} />)).toBe('');

    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-07-01T10:00:00+07:00'));
    vi.stubGlobal('window', { location: { search: '' } });
    expect(renderToStaticMarkup(<SeasonalSnowEdge variant="header" />)).toBe('');
    expect(renderToStaticMarkup(<SeasonalSnowEdge variant="bottom-nav" />)).toBe('');
  });

  it('render đúng lớp trang trí aria-hidden cho header desktop gồm viền tuyết, nhũ băng góc và 24 bông cố định', () => {
    const first = renderToStaticMarkup(<SeasonalSnowEdgeContent variant="header" />);
    const second = renderToStaticMarkup(<SeasonalSnowEdgeContent variant="header" />);

    expect(first).toBe(second);
    expect(first).toContain('aria-hidden="true"');
    expect(first).toContain('seasonal-snow-edge-header');
    expect(first).toContain('seasonal-desktop-snow-top');
    expect(first).toContain('seasonal-desktop-icicles-left');
    expect(first).toContain('seasonal-desktop-icicles-right');
    expect(first).toContain('seasonal-desktop-glints');
    expect(first).toContain('seasonal-desktop-region-fall');
    expect(first).toContain('seasonal-desktop-settle');
    expect(first.match(/class="seasonal-flake-fall(?:\s+is-settle)?"/g)).toHaveLength(24);
    expect(first.match(/class="seasonal-flake-fall is-settle"/g)).toHaveLength(6);
  });

  it('render đúng lớp trang trí aria-hidden cho thanh menu dưới gồm viền tuyết và 14 bông cố định', () => {
    const first = renderToStaticMarkup(<SeasonalSnowEdgeContent variant="bottom-nav" />);
    const second = renderToStaticMarkup(<SeasonalSnowEdgeContent variant="bottom-nav" />);

    expect(first).toBe(second);
    expect(first).toContain('aria-hidden="true"');
    expect(first).toContain('seasonal-snow-edge-bottom-nav');
    expect(first).toContain('seasonal-mobile-snow-bar');
    expect(first).toContain('seasonal-mobile-nav-fall');
    expect(first).toContain('seasonal-mobile-settle');
    expect(first.match(/class="seasonal-flake-fall(?:\s+is-settle)?"/g)).toHaveLength(14);
    expect(first.match(/class="seasonal-flake-fall is-settle"/g)).toHaveLength(4);
  });

  it('tự động bật trong mùa Noel giờ Việt Nam và tuân theo tham số QA ?season=noel|off', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-20T10:00:00+07:00'));
    vi.stubGlobal('window', { location: { search: '' } });
    expect(await renderLazy(<SeasonalSnowEdge variant="header" />)).toContain('seasonal-snow-edge-header');

    vi.stubGlobal('window', { location: { search: '?season=off' } });
    expect(renderToStaticMarkup(<SeasonalSnowEdge variant="header" />)).toBe('');

    vi.setSystemTime(new Date('2026-07-01T10:00:00+07:00'));
    vi.stubGlobal('window', { location: { search: '?season=noel' } });
    expect(await renderLazy(<SeasonalSnowEdge variant="bottom-nav" />)).toContain(
      'seasonal-snow-edge-bottom-nav',
    );
  });
});
