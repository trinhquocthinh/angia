import { Link } from '@tanstack/react-router';
import './profile-footer.css';

const FOOTER_LINKS = [
  { to: '/help' as const, iconSrc: '/images/help-center/book-open.svg', label: 'Hướng dẫn sử dụng' },
  { to: '/support' as const, iconSrc: '/images/help-center/help-circle.svg', label: 'Trung tâm trợ giúp' },
] as const;

export function ProfileFooter() {
  const year = new Date().getFullYear();
  return (
    <footer className="profile-footer" aria-label="Chân trang AN GEN">
      <div className="profile-footer-content">
        <div className="profile-footer-legal">
          <p className="profile-footer-copyright">
            <strong>AN GEN © {year}</strong> • Sổ tay sức khỏe gia đình. Bảo lưu mọi quyền.
          </p>
        </div>
        <nav className="profile-footer-links" aria-label="Liên kết hỗ trợ">
          {FOOTER_LINKS.map((item) => (
            <Link key={item.to} to={item.to} className="profile-footer-tile">
              <span className="profile-footer-tile-top" aria-hidden="true">
                <span className="profile-footer-icon">
                  <img src={item.iconSrc} width={18} height={18} alt="" aria-hidden="true" />
                </span>
                <img
                  className="profile-footer-arrow"
                  src="/images/help-center/arrow-up-right.svg"
                  width={16}
                  height={16}
                  alt=""
                  aria-hidden="true"
                />
              </span>
              <span className="profile-footer-label">{item.label}</span>
            </Link>
          ))}
        </nav>
      </div>
    </footer>
  );
}
