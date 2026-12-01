import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import { useLoginForm } from './useLoginForm';
import type { SubmitPasswordLogin } from './ports';
function loginModel(submitLogin: SubmitPasswordLogin, success = vi.fn(async () => undefined)) {
  let model!: ReturnType<typeof useLoginForm>;
  function Probe() {
    model = useLoginForm(submitLogin, success, false);
    return null;
  }
  renderToStaticMarkup(<Probe />);
  model.form.setValue('identifier', 'me.lan');
  model.form.setValue('password', 'matkhau123');
  return { model, success };
}
it('TC-744: gửi đúng hai trường rồi hoàn tất phiên', async () => {
  const submit = vi.fn<SubmitPasswordLogin>().mockResolvedValue({
    ok: true,
    data: {
      session: {
        csrfToken: 'csrf',
        expiresAt: '2026-12-01T00:00:00Z',
        passwordChangeRequired: false,
        passwordResetBy: null,
      },
    },
  });
  const { model, success } = loginModel(submit);
  await model.submit();
  expect(submit).toHaveBeenCalledWith({ identifier: 'me.lan', password: 'matkhau123' });
  expect(success).toHaveBeenCalledOnce();
});
it.each([
  'ERR_INVALID_CREDENTIALS',
  'ERR_ACCOUNT_LOCKED',
  'ERR_RATE_LIMITED',
  'ERR_AUTH_UNAVAILABLE',
  'NETWORK',
])('lỗi %s không hoàn tất phiên', async (code) => {
  const { model, success } = loginModel(async () => ({ ok: false, code }));
  await model.submit();
  expect(success).not.toHaveBeenCalled();
});
it('giữ trạng thái gửi trong lúc chờ phản hồi rồi mở lại form khi thất bại', async () => {
  let release!: (value: Awaited<ReturnType<SubmitPasswordLogin>>) => void;
  const { model, success } = loginModel(
    () =>
      new Promise((resolve) => {
        release = resolve;
      }),
  );
  const busy: boolean[] = [];
  const observed = { submitCount: true, isSubmitting: true };
  const unsubscribe = model.form.subscribe({
    formState: observed,
    callback: (state) => {
      busy.push(Boolean(state.isSubmitting));
    },
  });
  const pending = model.submit();
  await vi.waitFor(() => expect(release).toBeTypeOf('function'));
  expect(busy.at(-1)).toBe(true);
  release({ ok: false, code: 'ERR_INVALID_CREDENTIALS' });
  await pending;
  expect(busy.at(-1)).toBe(false);
  expect(success).not.toHaveBeenCalled();
  unsubscribe();
});

it('TC-748: chuyển thông tin phiên hạn chế cho bước hoàn tất đăng nhập', async () => {
  const data = {
    session: {
      csrfToken: 'restricted',
      expiresAt: '2026-12-01T00:00:00Z',
      passwordChangeRequired: true,
      passwordResetBy: 'Thịnh',
    },
  };
  const { model, success } = loginModel(async () => ({ ok: true, data }));
  await model.submit();
  expect(success).toHaveBeenCalledWith(data.session);
});

it('hiển thị lỗi ban đầu cho auth và locked từ URL callback', () => {
  let authModel!: ReturnType<typeof useLoginForm>;
  let lockedModel!: ReturnType<typeof useLoginForm>;
  function Probe() {
    authModel = useLoginForm(
      async () => ({ ok: false, code: 'NETWORK' }),
      async () => undefined,
      'auth',
    );
    lockedModel = useLoginForm(
      async () => ({ ok: false, code: 'NETWORK' }),
      async () => undefined,
      'locked',
    );
    return null;
  }
  renderToStaticMarkup(<Probe />);
  expect(authModel.error).toBe('Không thể xác thực tài khoản. Vui lòng thử lại.');
  expect(lockedModel.error).toBe('Tài khoản đang bị khoá. Liên hệ quản trị.');
});
