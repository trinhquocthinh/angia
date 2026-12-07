import { Link } from '@tanstack/react-router';
import { WeekIcon } from './WeekIcon';

export function ConsentRequiredCard({ main }: { main: boolean }) {
  return (
    <section className="week-empty-card" aria-label="Cần đồng thuận lưu dữ liệu">
      <div className="week-empty-illustration" aria-hidden="true">
        <WeekIcon name="empty-clock" size={34} />
      </div>
      <h2 className="week-empty-title">Hồ sơ chưa được đồng ý lưu dữ liệu</h2>
      <p className="week-empty-desc">
        {main
          ? 'Cần xác nhận đồng thuận lưu thông tin sức khỏe trước khi xem lịch dùng thuốc.'
          : 'Nhờ người chăm sóc chính gửi lời mời đồng thuận mới để xem lịch dùng thuốc của bạn.'}
      </p>
      <Link to="/" search={{ view: 'profiles' }} className="week-btn-secondary">
        <span>{main ? 'Hồ sơ gia đình' : 'Quản lý liên kết hồ sơ'}</span>
      </Link>
    </section>
  );
}
