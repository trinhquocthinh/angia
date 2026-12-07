import createClient from 'openapi-fetch';
import { describe, expect, it } from 'vitest';
import type { paths } from '@src/shared/api/schema.gen';
import { confirmedMorningSlot, sampleDoseWeek } from '../application/todayTestFixture.test-helper';
import { createTodayRepository } from './createTodayRepository';

describe('Adapter liều trong tuần (SPEC-089)', () => {
  it('SPEC-089: main và tài khoản liên kết đọc đúng route với from tùy chọn và cache no-store', async () => {
    const calls: Request[] = [];
    const client = createClient<paths>({
      baseUrl: 'https://test.local',
      fetch: async (request) => {
        calls.push(request);
        return Response.json(sampleDoseWeek);
      },
    });
    const repository = createTodayRepository(client);
    expect(await repository.getFamilyWeek()).toEqual(sampleDoseWeek);
    expect(await repository.getFamilyWeek('2026-12-14')).toEqual(sampleDoseWeek);
    expect(await repository.getSelfWeek()).toEqual(sampleDoseWeek);
    expect(await repository.getSelfWeek('2026-12-14')).toEqual(sampleDoseWeek);
    expect(calls.map((request) => [request.url, request.method, request.cache])).toEqual([
      ['https://test.local/api/family/dose-week', 'GET', 'no-store'],
      ['https://test.local/api/family/dose-week?from=2026-12-14', 'GET', 'no-store'],
      ['https://test.local/api/me/profile/dose-week', 'GET', 'no-store'],
      ['https://test.local/api/me/profile/dose-week?from=2026-12-14', 'GET', 'no-store'],
    ]);
  });

  it('SPEC-089: truyền tín hiệu hủy request tới transport', async () => {
    const controller = new AbortController();
    const repository = createTodayRepository(
      createClient<paths>({
        baseUrl: 'https://test.local',
        fetch: (request) =>
          new Promise((_resolve, reject) => {
            request.signal.addEventListener('abort', () => reject(request.signal.reason));
          }),
      }),
    );
    const pending = repository.getFamilyWeek(undefined, controller.signal);
    controller.abort();
    await expect(pending).rejects.toMatchObject({ name: 'AbortError' });
  });

  it('SPEC-089: giữ mã lỗi đồng thuận 409 và từ chối payload sai schema', async () => {
    const repoFor = (status: number, body: unknown) =>
      createTodayRepository(
        createClient<paths>({
          baseUrl: 'https://test.local',
          fetch: async () => Response.json(body, { status }),
        }),
      );
    await expect(
      repoFor(409, { error: { code: 'ERR_CONSENT_REQUIRED', message: 'Nội bộ' } }).getSelfWeek(),
    ).rejects.toMatchObject({ status: 409, code: 'ERR_CONSENT_REQUIRED' });
    await expect(repoFor(200, { ...sampleDoseWeek, days: [] }).getFamilyWeek()).rejects.toThrow();
  });

  it('SPEC-089: tái sử dụng xác nhận và hủy xác nhận SPEC-046 với CSRF', async () => {
    const calls: { method: string; url: string; body: string; csrf: string | null }[] = [];
    const repository = createTodayRepository(
      createClient<paths>({
        baseUrl: 'https://test.local',
        fetch: async (request) => {
          calls.push({
            method: request.method,
            url: request.url,
            body: await request.text(),
            csrf: request.headers.get('x-csrf-token'),
          });
          return request.method === 'DELETE' ? new Response(null, { status: 204 }) : Response.json({});
        },
      }),
    );
    const id = confirmedMorningSlot.reminderId!;
    await repository.confirm(id, 'csrf');
    await repository.undo(id, 'csrf');
    expect(calls).toEqual([
      {
        method: 'POST',
        url: `https://test.local/api/reminders/${id}/dose-confirmation`,
        body: '{}',
        csrf: 'csrf',
      },
      {
        method: 'DELETE',
        url: `https://test.local/api/reminders/${id}/dose-confirmation`,
        body: '',
        csrf: 'csrf',
      },
    ]);
  });
});
