import { Link } from '@tanstack/react-router';
import { AdminIcon } from '@src/features/family/presentation/components/AdminIcon';
import './profile-footer.css';

export function ProfileFooter() {
  const year = new Date().getFullYear();
  return (
    <footer className="profile-footer">
      <div className="profile-footer-content">
        <p className="profile-footer-copyright">
          AN GEN v1.1.0 © {year} • Sổ tay sức khỏe gia đình. Bảo lưu mọi quyền.
        </p>
        <div className="profile-footer-links">
          <Link to="/help">
            <span className="profile-footer-icon">
              <AdminIcon name="menu_book" size={18} />
            </span>
            Hướng dẫn sử dụng
          </Link>
          <span aria-hidden="true" className="profile-footer-separator">
            •
          </span>
          <span aria-disabled="true" title="Sắp ra mắt" className="profile-footer-soon">
            <span className="profile-footer-icon">
              <AdminIcon name="help" size={18} />
            </span>
            Trung tâm trợ giúp
          </span>
        </div>
      </div>
    </footer>
  );
}
