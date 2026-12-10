import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ComponentProps } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import { GoogleRegisterPage } from './GoogleRegisterPage';

vi.mock('@tanstack/react-router', () => ({
  useNavigate: () => vi.fn(),
  Link: ({ to, ...props }: ComponentProps<'a'> & { to: string }) => <a {...props} href={to} />,
}));

it('hiển thị màn hoàn tất đăng ký Google khi có pending và cảnh báo hết hạn khi 401', () => {
  const client = new QueryClient();
  client.setQueryData(
    ['account-google-pending'],
    { ok: true, data: { email: 'lan@gmail.com', displayName: 'Cô Lan' } },
    { updatedAt: Date.now() + 60_000 },
  );
  const html = renderToStaticMarkup(
    <QueryClientProvider client={client}>
      <GoogleRegisterPage />
    </QueryClientProvider>,
  );
  expect(html).toContain('Hoàn tất tạo tài khoản');
  expect(html).toContain('lan@gmail.com');
  expect(html).toContain('Tên của bạn');
  expect(html).toContain('Tôi trên 18 tuổi');
  expect(html).toMatch(
    /<input[^>]*name="ageConfirmed"[^>]*required=""|<input[^>]*required=""[^>]*name="ageConfirmed"/,
  );
  expect(html).toContain('Điều khoản sử dụng');
  expect(html).toContain('Chính sách quyền riêng tư');
  expect(html).not.toContain('checked=""');

  const expiredClient = new QueryClient();
  expiredClient.setQueryData(
    ['account-google-pending'],
    { ok: false, code: 'ERR_UNAUTHENTICATED', status: 401 },
    { updatedAt: Date.now() + 60_000 },
  );
  const expiredHtml = renderToStaticMarkup(
    <QueryClientProvider client={expiredClient}>
      <GoogleRegisterPage />
    </QueryClientProvider>,
  );
  expect(expiredHtml).toContain('Phiên đăng nhập Google đã hết hạn');
  expect(expiredHtml).toContain('href="/login"');
  client.clear();
  expiredClient.clear();
});
