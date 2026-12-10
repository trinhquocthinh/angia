import type { ComponentProps } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import type { DocumentType } from '../application/ports';
import type { UploadPage } from './UploadPage';
import { Route } from '@src/app/routes/upload';

const state = vi.hoisted(() => ({
  profileId: undefined as string | undefined,
  type: undefined as DocumentType | undefined,
}));

vi.mock('@tanstack/react-router', () => ({
  createFileRoute: () => (options: object) => ({
    options,
    useSearch: () => ({ profileId: state.profileId, type: state.type }),
  }),
}));

vi.mock('./UploadPage', () => ({
  UploadPage: ({ initialProfileId, initialType }: ComponentProps<typeof UploadPage>) => (
    <div data-profile={initialProfileId ?? 'none'} data-type={initialType ?? 'auto'} />
  ),
}));

it('SPEC-008: route /upload chỉ nhận profileId khác rỗng và type hợp lệ từ URL', () => {
  const validate = Route.options.validateSearch as ((search: Record<string, unknown>) => object) | undefined;
  expect(validate).toBeTypeOf('function');
  expect(validate!({ profileId: '  p-1  ', type: 'prescription' })).toEqual({
    profileId: 'p-1',
    type: 'prescription',
  });
  expect(validate!({ type: 'lab_result' })).toEqual({ type: 'lab_result' });
  expect(validate!({ type: 'device_reading' })).toEqual({ type: 'device_reading' });
  expect(validate!({ profileId: '   ', type: 'invalid' })).toEqual({});
  expect(validate!({ profileId: 123, type: ['prescription'] })).toEqual({});
});

it('SPEC-008: route /upload truyền initialProfileId và initialType xuống UploadPage', () => {
  const Component = Route.options.component as () => React.ReactNode;
  state.profileId = 'p-1';
  state.type = 'lab_result';
  const html = renderToStaticMarkup(<Component />);
  expect(html).toContain('data-profile="p-1"');
  expect(html).toContain('data-type="lab_result"');
});
