import type { InvitationView } from '../../application/invitationPorts';
import { InvitationIcon } from './InvitationIcon';

function InvitationProfileBanner({ view }: { view: InvitationView }) {
  return (
    <div className="mt-6 flex flex-wrap items-center justify-between gap-4 rounded-xl bg-accent-soft p-3.5">
      <div className="flex min-w-0 items-center gap-2">
        <span
          aria-hidden="true"
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-surface text-body font-semibold text-accent"
        >
          {Array.from(view.profileName)[0]}
        </span>
        <div className="min-w-0">
          <p className="text-caption text-text-secondary">Hồ sơ</p>
          <p className="break-words text-body font-semibold text-accent">{view.profileName}</p>
        </div>
      </div>
      {view.inviterName && (
        <div className="min-w-0 text-right">
          <p className="text-caption text-text-secondary">Người gửi link</p>
          <p className="break-words text-body font-medium text-accent">{view.inviterName}</p>
        </div>
      )}
    </div>
  );
}

export function InvitationSummary({ view }: { view: InvitationView }) {
  const inviter = view.inviterName ?? 'Người quản lý gia đình';
  const roleLabel = view.role === 'main' ? 'Người chăm sóc chính' : 'Thành viên';
  const benefits = [
    'Xem lịch uống thuốc và tự đánh dấu "Đã dùng" trên điện thoại của bạn',
    `Nhận thông báo nhắc thuốc đúng giờ cho hồ sơ "${view.profileName}"`,
    `Tham gia gia đình với vai trò ${roleLabel}; bạn có quyền rút đồng thuận bất cứ lúc nào`,
  ];
  return (
    <>
      <span className="inline-flex items-center gap-1.5 rounded-full bg-accent-soft px-2.5 py-1 text-caption text-text-secondary">
        <InvitationIcon name="shield" />
        Xác nhận quyền riêng tư
      </span>
      <h1 className="auth-heading mt-3 text-heading-1 font-semibold text-accent">
        {view.willJoinFamily
          ? `${inviter} mời bạn tham gia gia đình và nhận hồ sơ "${view.profileName}"`
          : 'Liên kết tài khoản với hồ sơ sức khỏe'}
      </h1>
      <InvitationProfileBanner view={view} />
      {view.willJoinFamily && (
        <ul className="mt-5 space-y-2.5 rounded-xl border border-border bg-surface p-4 text-body text-text-primary">
          {benefits.map((item) => (
            <li key={item} className="flex items-start gap-2.5">
              <span aria-hidden="true" className="mt-0.5 shrink-0 font-bold text-accent">
                ✓
              </span>
              <span>{item}</span>
            </li>
          ))}
        </ul>
      )}
      <div className="mt-5 flex items-start gap-3 rounded-xl bg-accent-soft p-4 text-text-secondary">
        <span className="mt-0.5 text-accent">
          <InvitationIcon name="shield" />
        </span>
        <div className="space-y-3 text-caption">
          <p>
            {inviter} mời bạn gắn tài khoản với hồ sơ <strong>{view.profileName}</strong> và đồng ý lưu thông
            tin sức khỏe của hồ sơ vào sổ sức khỏe gia đình AN GEN: đơn thuốc, kết quả xét nghiệm, chỉ số đo
            và lịch nhắc uống thuốc. Ảnh giấy tờ khám có thể được gửi tới dịch vụ nhận diện tự động ở nước
            ngoài để trích xuất chữ, sau khi người quản lý gia đình đã che thông tin định danh trên ảnh.
          </p>
          <p>
            <strong>Quyền của bạn:</strong> bạn có quyền không đồng ý. Nếu đồng ý, sau này bạn vẫn có thể tự
            rút đồng thuận, gỡ liên kết hoặc yêu cầu người quản lý gia đình xóa toàn bộ hồ sơ.
          </p>
        </div>
      </div>
    </>
  );
}
