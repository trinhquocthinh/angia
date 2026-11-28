import { Button } from '@src/shared/ui/button/Button';
import type { useHouseholdInvitationLink } from '../../application/useHouseholdInvitationLink';

type Props = {
  model: ReturnType<typeof useHouseholdInvitationLink>;
  csrfToken: string;
  joining: boolean;
};

export function HouseholdInvitationLinkActions({ model, csrfToken, joining }: Props) {
  const split = joining || model.canRetry;
  return (
    <div className="household-invite-link-actions" data-split={split ? 'true' : 'false'}>
      {joining && (
        <Button
          className="household-invite-link-primary"
          disabled={model.busy || !csrfToken}
          onClick={() => void model.accept()}
        >
          {model.busy ? 'Đang xác nhận…' : model.accepted ? 'Tải lại thông tin nhà' : 'Nhận lời mời'}
        </Button>
      )}
      {model.canRetry && (
        <Button className="household-invite-link-primary" onClick={() => void model.retry()}>
          Thử lại
        </Button>
      )}
      <Button
        variant="secondary"
        className="household-invite-link-secondary"
        disabled={model.busy}
        onClick={() => void model.decline()}
      >
        {joining && !model.accepted ? 'Không nhận' : 'Về trang chủ'}
      </Button>
    </div>
  );
}
