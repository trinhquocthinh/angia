import type { GuideHighlight, GuideSection } from '../domain/guideTypes.js';

const MEMBER_PROFILE_HIGHLIGHTS: readonly GuideHighlight[] = [
  {
    label: '1. Thuốc hôm nay',
    detail: 'Thuốc đang trong đợt dùng, nhật ký liều Khi cần & xác nhận buổi uống',
  },
  { label: '2. Lịch hẹn', detail: 'Ngày hẹn tái khám theo các đơn đã lưu' },
  { label: '3. Dòng thời gian', detail: 'Lịch sử sự kiện sức khỏe của riêng bạn theo ngày' },
  { label: '4. Diễn biến sức khỏe', detail: 'Biểu đồ huyết áp & đường huyết đã ghi nhận' },
  { label: '5. Kết quả xét nghiệm', detail: 'Các phiếu chỉ số xét nghiệm đã được duyệt lưu' },
  { label: '6. Nhiệt độ', detail: 'Ghi và xem lịch sử đo thân nhiệt (°C) theo ngày' },
  { label: '7. Đau nhức (tự ghi được)', detail: 'Tự thêm, sửa, xóa vấn đề đau (1–10) & bài tập' },
  { label: '8. Phạm vi riêng tư', detail: 'Chỉ xem hồ sơ của chính mình; không mở hồ sơ người khác' },
];

export const MEMBER_SECTIONS: readonly GuideSection[] = [
  {
    id: 'member-today',
    badge: 'Mục 1 · Thường ngày',
    meta: 'Lịch cá nhân',
    tocTitle: 'Liều trong tuần & thông báo',
    tocSubtitle: 'Xác nhận Đã dùng & bật chuông nhắc',
    title: 'Liều trong tuần & thông báo nhắc thuốc',
    description:
      'Mở Liều trong tuần để xem lịch thuốc cả tuần của riêng bạn và bấm Đã dùng sau khi uống (nếu bấm nhầm, chọn Hủy xác nhận ngay trong ngày). Bấm biểu tượng chuông Cài đặt thông báo ở góc trên để bật thông báo nhắc thuốc; thông báo trên màn hình khóa chỉ hiện chung từ AN GEN, không lộ tên người, tên thuốc hay dữ liệu sức khỏe.',
    steps: [
      {
        id: 'member-today-step',
        title: 'Xem và xác nhận liều thuốc theo buổi',
        summary:
          'Mỗi buổi thuốc hiển thị rõ tên thuốc và liều dùng đã lưu của riêng bạn để đối chiếu và bấm Đã dùng ngay trên màn hình chính.',
        screenshotSlug: 'today',
        screenshotLabel: 'Màn hình Liều trong tuần · Lịch thuốc theo buổi',
        screenshotAlt: 'Ảnh chụp màn hình Liều trong tuần hiển thị các buổi thuốc',
        tip: 'Mẹo: Nếu bấm nhầm Đã dùng, bạn có thể bấm Hủy xác nhận ngay trong ngày trên thẻ buổi thuốc đó.',
      },
    ],
  },
  {
    id: 'member-profile',
    badge: 'Mục 2 · Hồ sơ cá nhân',
    meta: '8 điểm trong Hồ sơ của tôi',
    tocTitle: 'Hồ sơ của tôi',
    tocSubtitle: 'Liên kết hồ sơ, xem chỉ số & tự ghi Đau nhức',
    title: 'Hồ sơ của tôi & tự ghi mục Đau nhức',
    description:
      'Mở đường dẫn liên kết từ Chủ hộ hoặc Đồng quản lý và bấm Liên kết và đồng ý để gắn hồ sơ với tài khoản của bạn. Sau khi liên kết, vào Hồ sơ của tôi để xem các mục sức khỏe cá nhân; riêng mục Đau nhức bạn được trực tiếp thêm, sửa, xóa vấn đề đau, lần ghi mức đau (thang 1–10) và bài tập của chính mình.',
    highlights: MEMBER_PROFILE_HIGHLIGHTS,
    steps: [
      {
        id: 'member-profile-step',
        title: 'Chuyển giữa các mục trong Hồ sơ của tôi và tự ghi Đau nhức',
        summary:
          'Dùng thanh mục ngay đầu trang Hồ sơ của tôi để xem từng nhóm dữ liệu sức khỏe của riêng mình và chủ động ghi nhận mục Đau nhức khi cần.',
        screenshotSlug: 'my-profile',
        screenshotLabel: 'Màn hình Hồ sơ của tôi · Dải mục sức khỏe cá nhân',
        screenshotAlt: 'Ảnh chụp màn hình Hồ sơ của tôi với các mục thuốc, chỉ số và Đau nhức',
      },
    ],
  },
  {
    id: 'member-account',
    badge: 'Mục 3 · Quyền dữ liệu & giao diện',
    meta: 'Chủ động kiểm soát',
    tocTitle: 'Đồng thuận, Tài khoản & rời nhà',
    tocSubtitle: 'Rút đồng thuận, Chữ lớn, xuất dữ liệu & Rời nhà',
    title: 'Quản lý đồng thuận, Tài khoản & rời nhà',
    description:
      'Tại mục Liều trong tuần, bấm Quản lý liên kết hồ sơ để mở thẻ Đồng thuận lưu thông tin sức khỏe, chọn Rút đồng thuận hoặc Gỡ liên kết (khi muốn đồng ý lại, nhờ Chủ hộ hoặc Đồng quản lý tạo đường dẫn liên kết mới). Tại Tài khoản, bật Chữ lớn, đổi nền Sáng / Tối / Theo máy, Xác minh email, dùng Tải dữ liệu của tôi (gồm trong 7 ngày sau khi bị gỡ khỏi nhà) hoặc Xoá tài khoản. Tại Nhà của tôi, bạn xem thành viên và bấm Rời nhà (chọn để lại hồ sơ cho gia đình hoặc xoá vĩnh viễn hồ sơ liên kết).',
    steps: [
      {
        id: 'member-account-step',
        title: 'Bật Chữ lớn, đổi nền và quản lý quyền dữ liệu cá nhân',
        summary:
          'Các thiết lập Chữ lớn và nền Sáng / Tối / Theo máy được lưu riêng trên từng thiết bị; phần Dữ liệu của tôi cho phép tải bản sao dữ liệu hoặc Xoá tài khoản bất kỳ lúc nào.',
        screenshotSlug: 'account',
        screenshotLabel: 'Màn hình Tài khoản · Chữ lớn, nền giao diện & dữ liệu cá nhân',
        screenshotAlt: 'Ảnh chụp trang Tài khoản với công tắc Chữ lớn và tuỳ chọn nền giao diện',
      },
    ],
  },
];
