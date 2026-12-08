import { Link } from '@tanstack/react-router';
import { SupportContactCard } from './SupportContactCard';
import './support-companion.css';

export function SupportCompanionCards() {
  return (
    <section className="support-companion-grid" aria-label="Hỗ trợ mở rộng">
      <article className="support-companion-card">
        <div className="support-companion-top">
          <span className="support-companion-icon" aria-hidden="true">
            <img
              className="support-icon-accent"
              src="/images/help-center/book-open.svg"
              width={22}
              height={22}
              alt=""
              aria-hidden="true"
            />
          </span>
          <div>
            <h3>Hướng dẫn sử dụng từng bước</h3>
            <p>
              <span className="support-text-desktop">
                Xem tài liệu có ảnh chụp giao diện thật và mục lục chi tiết theo từng vai trò trong gia đình.
              </span>
              <span className="support-text-mobile">
                Xem tài liệu có ảnh chụp màn hình theo từng vai trò.
              </span>
            </p>
          </div>
        </div>
        <Link to="/help" className="support-btn-primary">
          Mở Hướng dẫn sử dụng
          <img
            className="support-btn-arrow"
            src="/images/help-center/arrow-right.svg"
            width={17}
            height={17}
            alt=""
            aria-hidden="true"
          />
        </Link>
      </article>
      <SupportContactCard />
    </section>
  );
}
