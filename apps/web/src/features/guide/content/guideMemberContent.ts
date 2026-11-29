import type { GuideSection } from '../domain/guideTypes.js';

export const MEMBER_SECTIONS: readonly GuideSection[] = [
  {
    id: 'member-today',
    badge: 'Mục 1 · Thường ngày',
    meta: 'Lịch cá nhân',
    tocTitle: 'Liều hôm nay & thông báo',
    tocSubtitle: 'Xác nhận Đã dùng & bật chuông nhắc',
    title: 'Liều hôm nay & thông báo nhắc thuốc',
    description:
      'Mở Hôm nay để xem các buổi uống thuốc trong ngày của riêng bạn và bấm Đã dùng sau khi uống. Bấm biểu tượng chuông ở góc trên để bật thông báo nhắc thuốc trên điện thoại hoặc trình duyệt máy tính.',
    steps: [
      {
        id: 'member-today-step',
        title: 'Xem và xác nhận liều thuốc theo buổi',
        summary:
          'Mỗi buổi thuốc hiển thị rõ tên thuốc và liều dùng đã lưu để bạn đối chiếu và xác nhận ngay trên màn hình chính.',
        screenshotSlug: 'today',
        screenshotLabel: 'Màn hình Hôm nay · Lịch nhắc thuốc theo buổi',
        screenshotAlt: 'Ảnh chụp màn hình Hôm nay hiển thị các buổi thuốc trong ngày',
        tip: 'Mẹo: Nếu bấm nhầm Đã dùng, bạn có thể bấm Hủy xác nhận ngay trên thẻ buổi thuốc đó.',
      },
    ],
  },
  {
    id: 'member-profile',
    badge: 'Mục 2 · Hồ sơ cá nhân',
    meta: 'Chỉ mình bạn & gia đình theo dõi',
    tocTitle: 'Hồ sơ của tôi',
    tocSubtitle: 'Thuốc, chỉ số, tái khám & dòng thời gian',
    title: 'Hồ sơ của tôi',
    description:
      'Mở mục Hồ sơ của tôi để xem Thuốc đang dùng, Lịch tái khám, Dòng thời gian, Huyết áp & Đường huyết, Kết quả xét nghiệm, Nhiệt độ và Sổ đau nhức đã được liên kết với tài khoản của bạn.',
    steps: [
      {
        id: 'member-profile-step',
        title: 'Chuyển giữa các mục trong Hồ sơ của tôi',
        summary:
          'Dùng thanh mục ngay đầu trang để xem nhanh từng nhóm dữ liệu sức khỏe của riêng mình mà không cần đi qua màn hình quản lý chung.',
        screenshotSlug: 'my-profile',
        screenshotLabel: 'Màn hình Hồ sơ của tôi · Dải mục sức khỏe cá nhân',
        screenshotAlt: 'Ảnh chụp màn hình Hồ sơ của tôi với các mục thuốc, chỉ số và đồng thuận',
      },
    ],
  },
  {
    id: 'member-account',
    badge: 'Mục 3 · Quyền dữ liệu & giao diện',
    meta: 'Chủ động kiểm soát',
    tocTitle: 'Đồng thuận, Chữ lớn & rời nhà',
    tocSubtitle: 'Tự quản lý quyền & cài đặt thiết bị',
    title: 'Quản lý đồng thuận, Chữ lớn & rời nhà',
    description:
      'Bạn có thể rút hoặc xác nhận lại đồng thuận lưu trữ ngay trong Hồ sơ của tôi. Tại Tài khoản, hãy bật Chữ lớn hoặc đổi nền Sáng / Tối cho dễ nhìn, tải dữ liệu của mình về máy, hoặc vào Nhà của tôi khi muốn rời khỏi nhà hiện tại.',
    steps: [
      {
        id: 'member-account-step',
        title: 'Bật Chữ lớn, đổi nền và tải dữ liệu cá nhân',
        summary:
          'Các thiết lập Chữ lớn và nền giao diện được lưu riêng trên từng thiết bị; phần Dữ liệu của tôi cho phép tải bản sao dữ liệu bất kỳ lúc nào.',
        screenshotSlug: 'account',
        screenshotLabel: 'Màn hình Tài khoản · Chữ lớn, nền giao diện & dữ liệu cá nhân',
        screenshotAlt: 'Ảnh chụp trang Tài khoản với công tắc Chữ lớn và tuỳ chọn nền giao diện',
      },
    ],
  },
];
