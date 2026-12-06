import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useChristmasSeason } from './useChristmasSeason';

function SeasonProbe() {
  const active = useChristmasSeason();
  return <span data-season={String(active)} />;
}

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('Hook trạng thái mùa Noel useChristmasSeason', () => {
  it('cho phép bật ép qua tham số ?season=noel kể cả ngoài tháng 12', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-06-15T10:00:00+07:00'));
    vi.stubGlobal('window', { location: { search: '?season=noel' } });

    expect(renderToStaticMarkup(<SeasonProbe />)).toContain('data-season="true"');
  });

  it('cho phép tắt ép qua tham số ?season=off kể cả trong mùa Noel', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-24T20:00:00+07:00'));
    vi.stubGlobal('window', { location: { search: '?season=off' } });

    expect(renderToStaticMarkup(<SeasonProbe />)).toContain('data-season="false"');
  });

  it('tự động dùng lịch giờ Việt Nam khi không có tham số override', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-10T09:00:00+07:00'));
    vi.stubGlobal('window', { location: { search: '' } });
    expect(renderToStaticMarkup(<SeasonProbe />)).toContain('data-season="true"');

    vi.setSystemTime(new Date('2026-12-27T00:00:00+07:00'));
    expect(renderToStaticMarkup(<SeasonProbe />)).toContain('data-season="false"');
  });
});

describe('Ghi nhớ override mùa Noel trong phiên', () => {
  it('đọc lại ?season=off đã lưu ở sessionStorage khi trang sau không còn tham số', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-10T09:00:00+07:00'));
    const store = new Map<string, string>();
    const sessionStorage = {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => void store.set(key, value),
    };
    vi.stubGlobal('window', { location: { search: '?season=off' }, sessionStorage });
    expect(renderToStaticMarkup(<SeasonProbe />)).toContain('data-season="false"');
    vi.stubGlobal('window', { location: { search: '' }, sessionStorage });
    expect(renderToStaticMarkup(<SeasonProbe />)).toContain('data-season="false"');
  });
});
