import type * as React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { CurrentLegal, FetchCurrentLegal, FetchLegalMarkdown } from './ports';
import { useLegalDocumentReader } from './useLegalDocumentReader';

const harness = vi.hoisted(() => ({
  states: [] as unknown[],
  cleanups: [] as Array<() => void>,
  effectDeps: [] as Array<readonly unknown[] | undefined>,
  stateIdx: 0,
  effectIdx: 0,
}));

vi.mock('react', async (original) => ({
  ...(await original<typeof React>()),
  useState: <T,>(initial: T | (() => T)) => {
    const idx = harness.stateIdx++;
    if (harness.states.length <= idx) {
      harness.states.push(typeof initial === 'function' ? (initial as () => T)() : initial);
    }
    const set = (next: T | ((prev: T) => T)) => {
      const prev = harness.states[idx] as T;
      harness.states[idx] = typeof next === 'function' ? (next as (p: T) => T)(prev) : next;
    };
    return [harness.states[idx] as T, set];
  },
  useEffect: (effect: () => void | (() => void), deps?: readonly unknown[]) => {
    const idx = harness.effectIdx++;
    const prev = harness.effectDeps[idx];
    const changed = !prev || !deps || prev.length !== deps.length || deps.some((dep, i) => dep !== prev[i]);
    if (!changed) return;
    harness.effectDeps[idx] = deps;
    const cleanup = effect();
    if (typeof cleanup === 'function') harness.cleanups.push(cleanup);
  },
}));

const sampleLegal: CurrentLegal = {
  terms: {
    id: '11111111-1111-4111-8111-111111111111',
    kind: 'terms',
    version: '1.0',
    publishedAt: '2026-11-30T00:00:00Z',
    material: true,
    url: '/legal/terms-v1-0.md',
  },
  privacy: {
    id: '22222222-2222-4222-8222-222222222222',
    kind: 'privacy',
    version: '1.0',
    publishedAt: '2026-11-30T00:00:00Z',
    material: true,
    url: '/legal/privacy-v1-0.md',
  },
};

const flushMicrotasks = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

beforeEach(() => {
  harness.states.length = 0;
  harness.cleanups.length = 0;
  harness.effectDeps.length = 0;
  harness.stateIdx = 0;
  harness.effectIdx = 0;
});

afterEach(() => {
  for (const cleanup of harness.cleanups) cleanup();
});

function mount(params: {
  fileParam: unknown;
  docParam?: unknown;
  fetchCurrentLegal: FetchCurrentLegal;
  fetchLegalMarkdown: FetchLegalMarkdown;
}) {
  let model!: ReturnType<typeof useLegalDocumentReader>;
  function Probe() {
    harness.stateIdx = 0;
    harness.effectIdx = 0;
    model = useLegalDocumentReader(params);
    return null;
  }
  const rerender = () => {
    renderToStaticMarkup(<Probe />);
    return model;
  };
  return { rerender, model: rerender() };
}

it('TC-752: có ?file hợp lệ thì tải thẳng Markdown và vẫn hiển thị dù /api/legal/current lỗi', async () => {
  const fetchCurrentLegal = vi.fn<FetchCurrentLegal>().mockResolvedValue({ ok: false, code: 'NETWORK' });
  const fetchLegalMarkdown = vi
    .fn<FetchLegalMarkdown>()
    .mockResolvedValue({ ok: true, data: '# ĐIỀU KHOẢN SỬ DỤNG AN GEN\n\nPhiên bản: 1.0\n\nNội dung.' });

  const mounted = mount({ fileParam: 'terms-v1-0.md', fetchCurrentLegal, fetchLegalMarkdown });
  await flushMicrotasks();

  const ready = mounted.rerender();
  expect(fetchLegalMarkdown).toHaveBeenCalledWith('terms-v1-0.md');
  expect(ready.status).toBe('ready');
  expect(ready.file).toBe('terms-v1-0.md');
  expect(ready.document?.title).toBe('ĐIỀU KHOẢN SỬ DỤNG AN GEN');
  expect(ready.pdf).toEqual({
    href: '/legal-pdf/terms-v1-0.pdf',
    downloadName: 'dieu-khoan-su-dung-an-gia-v1.0.pdf',
  });
});

it('TC-752: không có ?file thì đọc /api/legal/current rồi mở bản terms hoặc privacy theo ?doc', async () => {
  const fetchCurrentLegal = vi.fn<FetchCurrentLegal>().mockResolvedValue({ ok: true, data: sampleLegal });
  const fetchLegalMarkdown = vi
    .fn<FetchLegalMarkdown>()
    .mockResolvedValue({ ok: true, data: '# CHÍNH SÁCH QUYỀN RIÊNG TƯ AN GEN\n\nNội dung.' });

  const mounted = mount({
    fileParam: undefined,
    docParam: 'privacy',
    fetchCurrentLegal,
    fetchLegalMarkdown,
  });
  await flushMicrotasks();

  const ready = mounted.rerender();
  expect(fetchLegalMarkdown).toHaveBeenCalledWith('privacy-v1-0.md');
  expect(ready.status).toBe('ready');
  expect(ready.switchLinks).toEqual({
    termsFile: 'terms-v1-0.md',
    privacyFile: 'privacy-v1-0.md',
  });
});

it('TC-752: ?file không hợp lệ trả trạng thái invalid và không gọi fetch Markdown', async () => {
  const fetchCurrentLegal = vi.fn<FetchCurrentLegal>().mockResolvedValue({ ok: true, data: sampleLegal });
  const fetchLegalMarkdown = vi.fn<FetchLegalMarkdown>();

  const mounted = mount({ fileParam: '../secret.md', fetchCurrentLegal, fetchLegalMarkdown });
  await flushMicrotasks();

  const state = mounted.rerender();
  expect(state.status).toBe('invalid');
  expect(fetchLegalMarkdown).not.toHaveBeenCalled();
  expect(state.switchLinks).toEqual({
    termsFile: 'terms-v1-0.md',
    privacyFile: 'privacy-v1-0.md',
  });
});

it('TC-752: không tải được bản hiện hành thì liên kết chuyển văn bản giữ đúng phiên bản 1.1 đang đọc', async () => {
  const fetchCurrentLegal = vi.fn<FetchCurrentLegal>().mockResolvedValue({ ok: false, code: 'NETWORK' });
  const fetchLegalMarkdown = vi
    .fn<FetchLegalMarkdown>()
    .mockResolvedValue({ ok: true, data: '# CHÍNH SÁCH QUYỀN RIÊNG TƯ AN GEN\n\nĐã tải.' });

  const mounted = mount({ fileParam: 'privacy-v1-1.md', fetchCurrentLegal, fetchLegalMarkdown });
  await flushMicrotasks();

  expect(mounted.rerender().switchLinks).toEqual({
    termsFile: 'terms-v1-1.md',
    privacyFile: 'privacy-v1-1.md',
  });
});

it('TC-752: 404 báo không tìm thấy và lỗi mạng hỗ trợ thử lại', async () => {
  const fetchCurrentLegal = vi.fn<FetchCurrentLegal>().mockResolvedValue({ ok: false, code: 'NETWORK' });
  const fetchLegalMarkdown = vi
    .fn<FetchLegalMarkdown>()
    .mockResolvedValueOnce({ ok: false, code: 'ERR_NOT_FOUND', status: 404 })
    .mockResolvedValueOnce({ ok: true, data: '# ĐIỀU KHOẢN SỬ DỤNG AN GEN\n\nĐã tải.' });

  const mounted = mount({ fileParam: 'missing.md', fetchCurrentLegal, fetchLegalMarkdown });
  await flushMicrotasks();

  const missing = mounted.rerender();
  expect(missing.status).toBe('not_found');
  expect(missing.errorMessage).toBe('Không tìm thấy văn bản pháp lý được yêu cầu.');

  missing.retry();
  mounted.rerender();
  await flushMicrotasks();
  expect(mounted.rerender().status).toBe('ready');
});
