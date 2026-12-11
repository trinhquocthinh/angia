import type { LinkableAccount, ProfileRequest } from '../../application/ports';
import { useProfileForm, type ProfileFormInitial } from '../useProfileForm';
import { ConsentFields } from './ConsentFields';
import { CreatorRecipientField } from './CreatorRecipientField';
import { NewProfileHeader } from './NewProfileHeader';
import { NewProfileSubmit } from './NewProfileSubmit';
import { ProfileFormFields } from './ProfileFormFields';
import { ProfileMetricsStep } from './ProfileMetricsStep';

type NewProfileFormProps = {
  familyName?: string | undefined;
  currentAccountId: string;
  currentAccountName?: string | undefined;
  accounts: LinkableAccount[];
  accountsLoading: boolean;
  accountsError: boolean;
  retry: () => void;
  pending: boolean;
  onSave: (body: ProfileRequest) => Promise<unknown>;
  onClose: () => void;
  initial?: ProfileFormInitial;
};

function ProfileInfoStep({
  form,
  props,
}: {
  form: ReturnType<typeof useProfileForm>;
  props: NewProfileFormProps;
}) {
  return (
    <>
      <ProfileFormFields
        displayName={form.displayName}
        birthYear={form.birthYear}
        age={form.age}
        linkedAccountId={form.linkedAccountId}
        showMetricsStep={form.showMetricsStep}
        errors={form.errors}
        accounts={props.accounts}
        accountsLoading={props.accountsLoading}
        accountsError={props.accountsError}
        retry={props.retry}
        currentAccountId={props.currentAccountId}
        onDisplayNameChange={form.setDisplayName}
        onBirthYearChange={form.setBirthYear}
        onLinkedAccountChange={form.setLinkedAccountId}
      />
      {!form.linkedAccountId && !(form.age !== null && form.age < 18) && (
        <CreatorRecipientField
          accountName={props.currentAccountName ?? 'bạn'}
          checked={form.assignCreatorAsRecipient}
          onChange={form.setAssignCreatorAsRecipient}
        />
      )}
      <ConsentFields
        mode={form.consentMode}
        draft={form.consentDraft}
        profileName={form.displayName}
        onChange={form.setConsentDraft}
      />
      <p className="px-0.5 text-caption text-text-secondary">
        {form.consentMode === 'invitation'
          ? 'Sau khi tạo, AN GEN hiện link để bạn gửi cho chính người này. Hồ sơ chỉ gắn với tài khoản khi họ xác nhận.'
          : 'Bạn có thể bỏ tick và tạo hồ sơ trước; chỉ ghi được dữ liệu sức khỏe sau khi xác nhận đồng ý.'}
      </p>
    </>
  );
}

const isSubmitDisabled = (form: ReturnType<typeof useProfileForm>, pending: boolean) =>
  pending ||
  form.consentResult.body === null ||
  (form.step === 2 && form.outOfRangeFields.length > 0 && !form.confirmOutOfRange);

export function NewProfileForm(props: NewProfileFormProps) {
  const { familyName, pending, onSave, onClose, currentAccountId, initial } = props;
  const form = useProfileForm(pending, onSave, currentAccountId, initial);
  const submitDisabled = isSubmitDisabled(form, pending);

  return (
    <>
      <NewProfileHeader
        titleId="new-profile-title"
        step={form.step}
        familyName={familyName}
        showStepper={form.showMetricsStep}
        pending={pending}
        onClose={onClose}
      />
      <form
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          void form.save({ includeMetrics: form.step === 2 });
        }}
        className="min-h-0 flex-auto overflow-y-auto overscroll-contain px-6 pt-5 max-md:px-5"
      >
        <fieldset disabled={pending} className="min-w-0 space-y-4">
          {form.step === 1 ? (
            <ProfileInfoStep form={form} props={props} />
          ) : (
            <ProfileMetricsStep
              displayName={form.displayName.trim()}
              birthYear={form.parsedBirthYear}
              age={form.age}
              isSenior={form.isSenior}
              metrics={form.metrics}
              errors={form.errors}
              outOfRangeFields={form.outOfRangeFields}
              confirmOutOfRange={form.confirmOutOfRange}
              onMetricChange={form.setMetricField}
              onConfirmOutOfRange={form.setConfirmOutOfRange}
            />
          )}
          {form.error && (
            <p role="alert" className="text-body text-danger">
              {form.error}
            </p>
          )}
          <NewProfileSubmit
            step={form.step}
            showMetricsStep={form.showMetricsStep}
            canContinue={form.hasConsent}
            submitDisabled={submitDisabled}
            pending={pending}
            onContinue={form.goToMetricsStep}
            onBack={form.goBackToInfoStep}
          />
        </fieldset>
      </form>
    </>
  );
}
