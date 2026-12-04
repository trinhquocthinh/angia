import { PushNote } from './PushNote';

export function PushNotes() {
  return (
    <>
      <PushNote icon="push-shield" title="Bảo vệ dữ liệu sức khỏe" className="push-bento-soft hidden lg:flex">
        Thông báo đẩy chỉ mang lời nhắc chung. Tên thuốc, liều lượng và thành viên không nằm trong thông báo;
        chỉ xem được sau khi đăng nhập AN GEN và kiểm tra quyền.
      </PushNote>
      <PushNote icon="push-info" title="Lưu ý hoạt động nền" className="push-bento-card">
        Đóng ứng dụng hoặc hết phiên đăng nhập không tự tắt thông báo. Đăng xuất hoặc chọn{' '}
        <strong className="font-semibold text-text-primary">“Tắt thông báo”</strong> sẽ ngừng gửi mới trên
        thiết bị này. Thông báo đã gửi có thể đến muộn.
      </PushNote>
    </>
  );
}
