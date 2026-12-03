import type { FieldValues, Path, UseFormReturn } from 'react-hook-form';
import type { CurrentLegal } from '../application/ports';
import { buildLegalReaderHref } from '../domain/legalReaderPath';
import { AccountCheckbox } from './AccountCheckbox';

type AgreementValues = FieldValues & {
  ageConfirmed: boolean;
  legalAgreed: boolean;
};

export function RegistrationAgreement<TValues extends AgreementValues>({
  form,
  legal,
}: {
  form: UseFormReturn<TValues>;
  legal: CurrentLegal | null;
}) {
  const errors = form.formState.errors;
  const ageError = typeof errors.ageConfirmed?.message === 'string' ? errors.ageConfirmed.message : undefined;
  const legalError = typeof errors.legalAgreed?.message === 'string' ? errors.legalAgreed.message : undefined;
  return (
    <>
      <AccountCheckbox
        label="Tôi trên 18 tuổi"
        error={ageError}
        {...form.register('ageConfirmed' as Path<TValues>)}
      />
      <AccountCheckbox
        required
        error={legalError}
        {...form.register('legalAgreed' as Path<TValues>, { required: true })}
        label={
          <>
            Tôi đồng ý với{' '}
            {legal ? (
              <a
                href={buildLegalReaderHref(legal.terms.url)}
                target="_blank"
                rel="noopener noreferrer"
                className="account-link"
              >
                Điều khoản sử dụng
              </a>
            ) : (
              'Điều khoản sử dụng'
            )}{' '}
            và{' '}
            {legal ? (
              <a
                href={buildLegalReaderHref(legal.privacy.url)}
                target="_blank"
                rel="noopener noreferrer"
                className="account-link"
              >
                Chính sách quyền riêng tư
              </a>
            ) : (
              'Chính sách quyền riêng tư'
            )}
          </>
        }
      />
    </>
  );
}
