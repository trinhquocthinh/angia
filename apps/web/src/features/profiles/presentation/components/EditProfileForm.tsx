import { EditProfileFields } from './EditProfileFields';
import type { ComponentProps } from 'react';
type Props = ComponentProps<typeof EditProfileFields> & {
  pending: boolean;
  error: string | null;
  onSubmit: () => void;
  onClose: () => void;
};
export function EditProfileForm({ pending, error, onSubmit, onClose, ...fields }: Props) {
  return (
    <form
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        if (!pending) onSubmit();
      }}
      className="p-6 sm:p-8"
    >
      <h2 id="edit-profile-title" className="auth-heading text-heading-2 font-semibold">
        Sửa hồ sơ
      </h2>
      <p id="edit-profile-description" className="mt-2 mb-6 text-caption text-text-secondary">
        Cập nhật năm sinh, chỉ số cơ thể và lựa chọn theo dõi huyết áp, đường huyết.
      </p>
      <fieldset disabled={pending} className="space-y-6">
        <EditProfileFields {...fields} />
        {error && (
          <p role="alert" className="text-body text-danger">
            {error}
          </p>
        )}
        <div className="flex flex-wrap justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className="min-h-12 cursor-pointer rounded-xl bg-accent-soft px-5 text-button-secondary font-semibold"
          >
            Hủy
          </button>
          <button
            type="submit"
            className="min-h-14 cursor-pointer rounded-xl bg-accent px-5 text-button-primary font-semibold text-on-accent disabled:opacity-55"
          >
            {pending ? 'Đang lưu…' : 'Lưu thay đổi'}
          </button>
        </div>
      </fieldset>
    </form>
  );
}
