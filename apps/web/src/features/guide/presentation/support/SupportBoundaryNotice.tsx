import './support-boundary.css';

export function SupportBoundaryNotice() {
  return (
    <section className="support-boundary-notice" aria-label="Lưu ý phạm vi ứng dụng">
      <span className="support-boundary-icon" aria-hidden="true">
        <img
          className="support-icon-accent"
          src="/images/help-center/info-circle.svg"
          width={19}
          height={19}
          alt=""
          aria-hidden="true"
        />
      </span>
      <div>
        <strong className="support-boundary-title">AN GEN không thay thế tư vấn của bác sĩ</strong>
        <p className="support-boundary-body">
          <span className="support-text-desktop">
            Ứng dụng chỉ hỗ trợ ghi chép, lưu trữ giấy tờ và nhắc lịch cho gia đình. Mọi thắc mắc về thuốc,
            liều lượng, triệu chứng hoặc kết quả xét nghiệm vui lòng trao đổi trực tiếp với bác sĩ hoặc cơ sở
            y tế.
          </span>
          <span className="support-text-mobile">
            Mọi thắc mắc về thuốc, triệu chứng hoặc kết quả xét nghiệm vui lòng trao đổi trực tiếp với bác sĩ.
          </span>
        </p>
      </div>
    </section>
  );
}
