import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  capturePendingInvitation,
  clearPendingInvitation,
} from '@src/features/household/application/pendingHouseholdInvitation';
import { PendingInvitationNotice } from './PendingInvitationNotice';

const VALID_TOKEN = 'Ab_9-'.repeat(8) + 'xyz';

function seedPendingInvitation() {
  capturePendingInvitation(
    { pathname: '/invite', search: '', hash: `#token=${VALID_TOKEN}` },
    { state: null, replaceState: () => undefined },
  );
}

function renderNotice(options: { showSsoNotice?: boolean; registrationOpen?: boolean } = {}) {
  const client = new QueryClient();
  if (options.registrationOpen !== undefined) {
    client.setQueryData(['account', 'registration-switch'], options.registrationOpen);
  }
  const props = options.showSsoNotice ? { showSsoNotice: true } : {};
  const html = renderToStaticMarkup(
    <QueryClientProvider client={client}>
      <PendingInvitationNotice {...props} />
    </QueryClientProvider>,
  );
  const query = client.getQueryCache().find({ queryKey: ['account', 'registration-switch'] });
  client.clear();
  return { html, query };
}

afterEach(() => {
  clearPendingInvitation();
  vi.unstubAllGlobals();
});

describe('Thông báo lời mời đang chờ trước đăng nhập/đăng ký', () => {
  it('TC-775 / SPEC-065: không có lời mời đang chờ thì không hiển thị và không gọi API registration-switch', () => {
    const fetchSpy = vi.fn();
    vi.stubGlobal('fetch', fetchSpy);
    const { html, query } = renderNotice({ showSsoNotice: true });
    expect(html).toBe('');
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(query?.state.fetchStatus ?? 'idle').toBe('idle');
  });

  it('TC-775 / SPEC-060a: có lời mời trên /login khi đang mở đăng ký thì hiện lưu ý Google SSO', () => {
    seedPendingInvitation();
    const { html } = renderNotice({ showSsoNotice: true, registrationOpen: true });
    expect(html).toContain('Đăng nhập hoặc tạo tài khoản để nhận lời mời.');
    expect(html).toContain('mt-5');
    expect(html).toContain('Sau khi đăng nhập Google, hãy mở lại link lời mời — không bấm Tạo nhà mới.');
    expect(html).not.toContain('Hệ thống đang tắt mở đăng ký tự do');
  });

  it('TC-832 / SPEC-074: có lời mời trên /login khi tắt mở đăng ký thì khuyên dùng mật khẩu hoặc Tạo tài khoản', () => {
    seedPendingInvitation();
    const { html } = renderNotice({ showSsoNotice: true, registrationOpen: false });
    expect(html).toContain('Đăng nhập hoặc tạo tài khoản để nhận lời mời.');
    expect(html).toContain('mt-5');
    expect(html).toContain('Sau khi đăng nhập Google, hãy mở lại link lời mời — không bấm Tạo nhà mới.');
    expect(html).toContain('Hệ thống đang tắt mở đăng ký tự do');
    expect(html).toContain('Tạo tài khoản');
  });

  it('TC-775: trên /register hoặc /register/google không bật showSsoNotice thì không hiện lưu ý Google SSO', () => {
    const fetchSpy = vi.fn();
    vi.stubGlobal('fetch', fetchSpy);
    seedPendingInvitation();
    const { html, query } = renderNotice({ showSsoNotice: false });
    expect(html).toContain('Đăng nhập hoặc tạo tài khoản để nhận lời mời.');
    expect(html).not.toContain('Sau khi đăng nhập Google');
    expect(html).not.toContain('Hệ thống đang tắt mở đăng ký tự do');
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(query?.state.fetchStatus ?? 'idle').toBe('idle');
  });
});
