import { Button } from '@src/shared/ui/button/Button';
export function RegistrationProofNotice({
  failed,
  loading,
  retry,
}: {
  failed: boolean;
  loading: boolean;
  retry: () => void;
}) {
  if (failed)
    return (
      <div>
        <p role="alert">Không thể hoàn tất xác minh đăng ký. Vui lòng thử lại.</p>
        <Button type="button" variant="secondary" onClick={retry}>
          Thử lại xác minh
        </Button>
      </div>
    );
  return loading ? <p aria-live="polite">Đang xác minh đăng ký…</p> : null;
}
