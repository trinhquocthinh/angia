export function RegistrationHeading({
  titleId = 'register-title',
  title = 'Tạo tài khoản',
  subtitle = 'Bắt đầu sổ tay sức khỏe gia đình mình.',
}: {
  titleId?: string;
  title?: string;
  subtitle?: string;
}) {
  return (
    <div className="login-form-heading">
      <span className="login-heading-icon">
        <img src="/images/register/clay/heading.svg" width="32" height="32" alt="" />
      </span>
      <div>
        <h2 id={titleId}>{title}</h2>
        <p>{subtitle}</p>
      </div>
    </div>
  );
}
