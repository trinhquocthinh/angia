import type { ComponentProps } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import type { ManualRecordPage } from './ManualRecordPage';
import { Route } from '@src/app/routes/profiles.$profileId_.manual';

const state = vi.hoisted(() => ({ type: undefined as 'prescription' | undefined }));
vi.mock('@tanstack/react-router', () => ({
  createFileRoute: () => (options: object) => ({
    options,
    useParams: () => ({ profileId: 'me' }),
    useSearch: () => ({ type: state.type }),
  }),
}));
vi.mock('./ManualRecordPage', () => ({
  ManualRecordPage: ({ profileId, initialType }: ComponentProps<typeof ManualRecordPage>) => (
    <div data-profile={profileId} data-type={initialType ?? 'choose'} />
  ),
}));

it('route nhập tay chỉ chấp nhận gợi ý loại đơn thuốc từ URL', () => {
  const validate = Route.options.validateSearch as (search: Record<string, unknown>) => object;
  expect(validate({ type: 'prescription' })).toEqual({ type: 'prescription' });
  for (const type of [undefined, 'lab_result', 'không hợp lệ', ['prescription']]) {
    expect(validate({ type })).toEqual({});
  }
});

it('route truyền loại đơn thuốc xuống trang và giữ lựa chọn loại khi không có tham số', () => {
  const Component = Route.options.component as () => React.ReactNode;
  state.type = 'prescription';
  expect(renderToStaticMarkup(<Component />)).toContain('data-type="prescription"');
  state.type = undefined;
  expect(renderToStaticMarkup(<Component />)).toContain('data-type="choose"');
  expect(renderToStaticMarkup(<Component />)).toContain('data-profile="me"');
});
