import type { FieldValues, Path, UseFormReturn } from 'react-hook-form';
import type { CurrentLegal } from '../application/ports';
import { buildLegalReaderHref } from '../domain/legalReaderPath';
import { AccountCheckbox } from './AccountCheckbox';

const AGE_REQUIRED_MESSAGE = 'Vui lòng xác nhận bạn trên 18 tuổi.';

type AgreementValues = FieldValues & {
  ageConfirmed: boolean;
  legalAgreed: boolean;
};

function LegalDocumentLink({ url, label }: { url: string | undefined; label: string }) {
  if (!url) return label;
  return (
    <a href={buildLegalReaderHref(url)} target="_blank" rel="noopener noreferrer" className="account-link">
      {label}
    </a>
  );
}

export function RegistrationAgreement<TValues extends AgreementValues>({
  form,
  legal,
}: {
  form: UseFormReturn<TValues>;
  legal: CurrentLegal | null;
}) {
  const errors = form.formState.errors;
  const ageField = 'ageConfirmed' as Path<TValues>;
  const ageError = typeof errors.ageConfirmed?.message === 'string' ? errors.ageConfirmed.message : undefined;
  const legalError = typeof errors.legalAgreed?.message === 'string' ? errors.legalAgreed.message : undefined;
  return (
    <>
      <AccountCheckbox
        required
        label="Tôi trên 18 tuổi"
        error={ageError}
        onInvalid={() => {
          form.setError(ageField, { type: 'required', message: AGE_REQUIRED_MESSAGE });
        }}
        {...form.register(ageField, {
          required: AGE_REQUIRED_MESSAGE,
          onChange: (event: { target?: { checked?: boolean } }) => {
            if (event.target?.checked) form.clearErrors(ageField);
          },
        })}
      />
      <AccountCheckbox
        required
        error={legalError}
        {...form.register('legalAgreed' as Path<TValues>, { required: true })}
        label={
          <>
            Tôi đồng ý với <LegalDocumentLink url={legal?.terms.url} label="Điều khoản sử dụng" /> và{' '}
            <LegalDocumentLink url={legal?.privacy.url} label="Chính sách quyền riêng tư" />
          </>
        }
      />
    </>
  );
}
