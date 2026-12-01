import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { accountErrorMessage } from './accountErrorMessage';
import type { LoginRequest, SubmitPasswordLogin } from './ports';
function resolveInitialError(initialError: 'auth' | 'locked' | boolean): string | null {
  if (initialError === 'locked') return accountErrorMessage('ERR_ACCOUNT_LOCKED');
  if (initialError === 'auth' || initialError === true) {
    return 'Không thể xác thực tài khoản. Vui lòng thử lại.';
  }
  return null;
}

export function useLoginForm(
  submitLogin: SubmitPasswordLogin,
  onSuccess: (session: {
    csrfToken: string;
    expiresAt: string;
    passwordChangeRequired: boolean;
    passwordResetBy: string | null;
  }) => Promise<unknown>,
  initialError: 'auth' | 'locked' | boolean = false,
) {
  const form = useForm<LoginRequest>({ defaultValues: { identifier: '', password: '' } });
  const [error, setError] = useState<string | null>(() => resolveInitialError(initialError));
  const submit = form.handleSubmit(async (values) => {
    setError(null);
    const result = await submitLogin(values);
    if (result.ok) await onSuccess(result.data.session);
    else setError(accountErrorMessage(result.code));
  });
  return { form, error, submit };
}
