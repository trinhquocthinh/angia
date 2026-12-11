import { useState } from 'react';
import type { InvitationDecision, InvitationView } from '../../application/invitationPorts';
import { InvitationIcon } from './InvitationIcon';

const ACCEPT_BTN =
  'flex min-h-[48px] cursor-pointer items-center justify-center gap-2 rounded-xl bg-accent px-5 py-3 text-caption font-semibold text-on-accent disabled:cursor-not-allowed disabled:opacity-55';
const DECLINE_BTN =
  'flex min-h-[48px] cursor-pointer items-center justify-center gap-2 rounded-xl border border-border bg-accent-soft px-5 py-3 text-caption font-semibold text-text-primary transition-colors hover:bg-choice-soft disabled:opacity-55';

function InvitationConsentCheckbox({
  profileName,
  agreed,
  pending,
  onChange,
}: {
  profileName: string;
  agreed: boolean;
  pending: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <label className="mt-4 flex min-h-12 cursor-pointer items-start gap-3 rounded-xl border border-border bg-surface p-3.5 text-body text-text-primary">
      <input
        type="checkbox"
        checked={agreed}
        disabled={pending}
        onChange={(event) => onChange(event.target.checked)}
        className="mt-0.5 h-5 w-5 shrink-0 accent-accent"
      />
      <span>
        Tôi đã đọc và đồng ý lưu thông tin sức khỏe của hồ sơ <strong>{profileName}</strong> trên AN GEN.
      </span>
    </label>
  );
}

export function InvitationResponseActions({
  view,
  accountName,
  pending,
  onDecision,
}: {
  view: InvitationView;
  accountName: string;
  pending: boolean;
  onDecision: (decision: InvitationDecision) => void;
}) {
  // BR-009: hộp kiểm đồng thuận luôn mặc định trống, yêu cầu người dùng tự chạm xác nhận.
  const [agreed, setAgreed] = useState(false);
  return (
    <div className="mt-6">
      <p className="rounded-xl bg-accent-soft p-4 text-body font-medium text-accent">
        Bạn đang đăng nhập là <span className="break-words">{accountName}</span>. Hồ sơ "{view.profileName}"
        sẽ gắn với tài khoản này.
      </p>
      {view.consentNote === 'withdrawn_before' && (
        <p className="mt-3 text-caption text-text-secondary">
          Hồ sơ này từng bị rút đồng thuận. Nếu bạn đồng ý, AN GEN sẽ lưu thông tin sức khỏe của hồ sơ trở
          lại.
        </p>
      )}
      <InvitationConsentCheckbox
        profileName={view.profileName}
        agreed={agreed}
        pending={pending}
        onChange={setAgreed}
      />
      <p className="mt-3 flex items-start gap-2.5 rounded-lg bg-accent-soft/70 p-3 text-caption text-text-secondary">
        <InvitationIcon name="info" />
        <span>
          Nếu link này không dành cho bạn, đừng bấm nút nào: hãy đóng trang và báo cho người gửi. Bấm{' '}
          <strong>Không đồng ý</strong> sẽ dừng lưu thông tin sức khỏe của hồ sơ.
        </span>
      </p>
      <div className="mt-6 flex flex-col gap-3">
        <button
          type="button"
          disabled={pending || !agreed}
          onClick={() => onDecision('accepted')}
          className={ACCEPT_BTN}
        >
          <InvitationIcon name="check" />
          {pending ? 'Đang gửi…' : 'Đồng ý & Xem lịch thuốc'}
        </button>
        <button
          type="button"
          disabled={pending}
          onClick={() => onDecision('declined')}
          className={DECLINE_BTN}
        >
          <InvitationIcon name="close" />
          Không đồng ý
        </button>
      </div>
    </div>
  );
}
