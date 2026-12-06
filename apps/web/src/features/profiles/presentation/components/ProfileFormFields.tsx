import type { LinkableAccount } from '../../application/ports';
import { ProfileIdentityFields } from './ProfileIdentityFields';

type ProfileFormFieldsProps = {
  displayName: string;
  birthYear: string;
  age: number | null;
  linkedAccountId: string;
  showMetricsStep: boolean;
  errors: { displayName?: string; birthYear?: string; linkedAccountId?: string };
  accounts: LinkableAccount[];
  accountsLoading: boolean;
  accountsError: boolean;
  retry: () => void;
  currentAccountId: string;
  onDisplayNameChange: (value: string) => void;
  onBirthYearChange: (value: string) => void;
  onLinkedAccountChange: (value: string) => void;
};

function LinkedAccountNotices({
  error,
  loading,
  failed,
  retry,
}: {
  error?: string | undefined;
  loading: boolean;
  failed: boolean;
  retry: () => void;
}) {
  return (
    <>
      {error && (
        <p id="account-error" role="alert" className="text-caption text-danger">
          {error}
        </p>
      )}
      <p className="text-caption text-text-secondary">
        Chỉ tài khoản trong gia đình chưa có hồ sơ liên kết được hiển thị.
      </p>
      {loading && (
        <p role="status" className="text-caption text-text-secondary">
          Đang tải tài khoản…
        </p>
      )}
      {failed && (
        <p role="alert" className="text-caption text-danger">
          Không thể tải tài khoản.{' '}
          <button type="button" onClick={retry} className="min-h-11 cursor-pointer underline">
            Thử lại
          </button>
        </p>
      )}
    </>
  );
}

function LinkedAccountField(props: ProfileFormFieldsProps) {
  const error = props.errors.linkedAccountId;
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor="profile-account" className="text-body font-semibold text-text-primary">
        Liên kết tài khoản <span className="text-caption font-normal text-text-secondary">(tùy chọn)</span>
      </label>
      <div className="relative">
        <select
          id="profile-account"
          name="linkedAccountId"
          value={props.linkedAccountId}
          onChange={(event) => props.onLinkedAccountChange(event.currentTarget.value)}
          className="block min-h-[50px] w-full appearance-none rounded-[14px] border-[1.5px] border-border/75 bg-bg pr-10 pl-4 text-body text-text-primary focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-focus"
          disabled={props.accountsLoading || props.accountsError}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? 'account-error' : undefined}
        >
          <option value="">Không liên kết tài khoản</option>
          {props.accounts.map((account) => (
            <option key={account.id} value={account.id}>
              {account.id === props.currentAccountId
                ? `Đây là hồ sơ của tôi — ${account.displayName}`
                : account.displayName}
            </option>
          ))}
        </select>
        <img
          src="/images/household/stitch/member-chevron.svg"
          alt=""
          width={18}
          height={18}
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 right-3.5 h-[18px] w-[18px] -translate-y-1/2 rotate-90"
        />
      </div>
      <LinkedAccountNotices
        error={error}
        loading={props.accountsLoading}
        failed={props.accountsError}
        retry={props.retry}
      />
    </div>
  );
}

export function ProfileFormFields(props: ProfileFormFieldsProps) {
  return (
    <>
      <ProfileIdentityFields
        displayName={props.displayName}
        birthYear={props.birthYear}
        age={props.age}
        showMetricsStep={props.showMetricsStep}
        errors={props.errors}
        onDisplayNameChange={props.onDisplayNameChange}
        onBirthYearChange={props.onBirthYearChange}
      />
      <LinkedAccountField {...props} />
    </>
  );
}
