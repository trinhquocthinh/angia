import { Field } from '@src/shared/ui/field/Field';
import type { FormEventHandler } from 'react';
import type { UseFormReturn } from 'react-hook-form';
import type { CurrentLegal } from '../application/ports';
import { FormAlert } from './FormAlert';
import { LoginSubmitButton } from './LoginSubmitButton';
import { RegistrationAgreement } from './RegistrationAgreement';
import { shakeRegistrationField } from './shakeRegistrationField';

type GoogleFormValues = { displayName: string; ageConfirmed: boolean; legalAgreed: boolean };

export function GoogleRegisterForm({
  form,
  email,
  legal,
  disabled,
  error,
  onSubmit,
}: {
  form: UseFormReturn<GoogleFormValues>;
  email: string | undefined;
  legal: CurrentLegal | null;
  disabled: boolean;
  error: string | null;
  onSubmit: FormEventHandler<HTMLFormElement>;
}) {
  const busy = form.formState.isSubmitting;
  return (
    <form
      className="registration-form"
      onSubmit={onSubmit}
      onInvalidCapture={shakeRegistrationField}
      aria-busy={busy}
    >
      <fieldset disabled={busy} className="login-fields flex flex-col gap-6">
        <p className="text-caption text-text-secondary">
          Tài khoản Google: <strong className="font-semibold text-text-primary">{email ?? '…'}</strong>
        </p>
        <div className="registration-control registration-name">
          <Field
            placeholder="Lan, Minh…"
            label="Tên của bạn"
            autoComplete="name"
            required
            error={form.formState.errors.displayName?.message}
            {...form.register('displayName')}
          />
        </div>
        <div className="registration-agreement">
          <RegistrationAgreement form={form} legal={legal} />
        </div>
        <div className="registration-submit">
          <LoginSubmitButton
            busy={busy}
            disabled={disabled}
            label="Hoàn tất tạo tài khoản"
            pending="Đang tạo tài khoản…"
          />
        </div>
        <FormAlert message={error} />
      </fieldset>
    </form>
  );
}
