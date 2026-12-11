export function RecipientNotice() {
  return (
    <section className="rounded-2xl bg-surface p-8" aria-labelledby="recipient-notice-title">
      <h2 id="recipient-notice-title" className="auth-heading text-heading-2 text-accent">
        Bạn là thành viên nhận nhắc thuốc
      </h2>
      <p className="mt-4 text-caption text-text-secondary">
        Tài khoản này chỉ nhận nhắc thuốc. Người chăm sóc chính trong gia đình quản lý hồ sơ sức khỏe và gửi
        liên kết xác nhận.
      </p>
    </section>
  );
}
