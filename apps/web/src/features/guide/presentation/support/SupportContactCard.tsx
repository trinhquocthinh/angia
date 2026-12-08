export function SupportContactCard() {
  return (
    <article className="support-companion-card support-companion-card-warm">
      <div className="support-companion-top">
        <span className="support-companion-icon" aria-hidden="true">
          <img
            className="support-icon-accent"
            src="/images/help-center/message-square.svg"
            width={22}
            height={22}
            alt=""
            aria-hidden="true"
          />
        </span>
        <div>
          <h3>Cần thêm hỗ trợ?</h3>
          <p>
            <span className="support-text-desktop">
              Nếu vẫn gặp vướng mắc về kỹ thuật hoặc tài khoản, bạn có thể nhắn trực tiếp cho đội ngũ AN GEN.
            </span>
            <span className="support-text-mobile">Nhắn đội ngũ AN GEN khi gặp vướng mắc thao tác.</span>
          </p>
        </div>
      </div>
      <a className="support-contact-box" href="mailto:hotro@famizi.vn">
        <span className="support-contact-label">Email hỗ trợ</span>
        <span className="support-contact-value">hotro@famizi.vn</span>
      </a>
    </article>
  );
}
