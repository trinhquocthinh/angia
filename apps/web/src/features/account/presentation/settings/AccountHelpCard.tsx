import { Link } from '@tanstack/react-router';
import { AdminIcon } from '@src/features/family/presentation/components/AdminIcon';

export function AccountHelpCard({ hasFamily }: { hasFamily: boolean }) {
  return (
    <section className="account-card" aria-labelledby="account-help-heading">
      <div className="account-card-title-group">
        <span className="account-3d-tile account-3d-mail-3d" aria-hidden="true">
          <span className="account-3d-inner">
            <AdminIcon name="menu_book" size={24} />
          </span>
        </span>
        <h2 id="account-help-heading" className="account-card-title">
          Hướng dẫn sử dụng
        </h2>
      </div>
      <p className="text-caption text-text-secondary">
        Xem hướng dẫn từng bước theo vai trò trong gia đình và cách che thông tin cá nhân trên giấy tờ.
      </p>
      <div className="account-help-actions">
        <Link to="/help" className="account-secondary-btn account-help-link">
          Mở trang Hướng dẫn
        </Link>
        {hasFamily && (
          <Link to="/" search={{ tour: 1 }} className="account-secondary-btn account-help-link">
            Xem lại hướng dẫn nhanh
          </Link>
        )}
      </div>
    </section>
  );
}
