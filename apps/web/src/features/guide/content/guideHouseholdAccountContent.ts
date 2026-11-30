import type { GuideHighlight, GuideSection } from '../domain/guideTypes.js';

const OWNER_HOUSEHOLD_HIGHLIGHTS: readonly GuideHighlight[] = [
  {
    label: '1. Mời & thu hồi lời mời',
    detail: 'Tạo mã 8 ký tự hoặc đường dẫn (hiệu lực 7 ngày) cho Đồng quản lý hoặc Thành viên',
  },
  {
    label: '2. Thành viên & Phân quyền',
    detail: 'Đổi vai trò, đặt lại mật khẩu tạm hoặc gỡ thành viên khi không còn tham gia',
  },
  {
    label: '3. Trao quyền Chủ hộ',
    detail: 'Chọn một Đồng quản lý tiếp nhận; quyền chỉ chuyển khi người đó chấp nhận',
  },
  {
    label: '4. Xoá nhà (khi còn 1 người)',
    detail: 'Mở sau 7 ngày kể từ lần gỡ gần nhất; có 24 giờ chờ thu hồi trước khi xoá vĩnh viễn',
  },
];

const CO_MANAGER_HOUSEHOLD_HIGHLIGHTS: readonly GuideHighlight[] = [
  {
    label: '1. Mời & thu hồi lời mời',
    detail: 'Bấm + Mời người thân tạo mã 8 ký tự hoặc đường dẫn (hạn 7 ngày) và thu hồi khi chưa dùng',
  },
  {
    label: '2. Đổi vai trò & đặt lại mật khẩu',
    detail: 'Đổi vai trò Đồng quản lý / Thành viên và Đặt lại mật khẩu tạm cho thành viên khác',
  },
  {
    label: '3. Gỡ thành viên khỏi nhà',
    detail: 'Gỡ khỏi nhà các thành viên khác khi cần (không áp dụng lên tài khoản Chủ hộ)',
  },
  {
    label: '4. Rời nhà chủ động',
    detail: 'Tự bấm Rời nhà bất kỳ lúc nào hoặc phản hồi khi nhận đề nghị làm Chủ hộ',
  },
];

export const OWNER_HOUSEHOLD_SECTION: GuideSection = {
  id: 'buoc-4-nha',
  badge: 'Mục 4 · Quản lý Nhà & Chủ hộ',
  meta: 'Quyền Chủ hộ',
  tocTitle: 'Mời người thân & Nhà',
  tocSubtitle: 'Thành viên, Trao quyền Chủ hộ & Xoá nhà',
  title: 'Mời người thân & quản lý Nhà (Chủ hộ)',
  description:
    'Mở Nhà của tôi và bấm + Mời người thân để tạo mã 8 ký tự hoặc đường dẫn mời (hiệu lực 7 ngày) cho Đồng quản lý hoặc Thành viên, sau đó quản lý tại Thành viên & Phân quyền. Riêng Chủ hộ có 2 thẩm quyền tại Quản trị Quyền Chủ hộ & Pháp lý nhà: Trao quyền Chủ hộ (chọn một Đồng quản lý, quyền chỉ chuyển khi người đó chấp nhận và bạn thành Đồng quản lý) và Xoá nhà (chỉ mở khi bạn là tài khoản duy nhất trong nhà và sau 7 ngày kể từ lần gỡ thành viên gần nhất; có 24 giờ chờ thu hồi trước khi xoá vĩnh viễn dữ liệu và ảnh).',
  highlights: OWNER_HOUSEHOLD_HIGHLIGHTS,
  steps: [
    {
      id: 'owner-household',
      title: 'Quản lý thành viên và quyền Chủ hộ',
      summary:
        'Tạo hoặc thu hồi lời mời đang chờ, đổi vai trò, đặt lại mật khẩu tạm, gỡ thành viên khỏi nhà và thực hiện 2 quyền riêng của Chủ hộ khi cần.',
      screenshotSlug: 'household',
      screenshotLabel: 'Màn hình Nhà của tôi · Thành viên & quyền Chủ hộ',
      screenshotAlt: 'Ảnh chụp màn hình Nhà của tôi với danh sách thành viên và nút mời người thân',
      tip: 'Lưu ý: Nếu nhà còn người khác mà bạn muốn rời nhà, hãy thực hiện Trao quyền Chủ hộ trước.',
    },
  ],
};

export const CO_MANAGER_HOUSEHOLD_SECTION: GuideSection = {
  id: 'buoc-4-nha',
  badge: 'Mục 4 · Quản lý Nhà',
  meta: 'Quyền Đồng quản lý',
  tocTitle: 'Mời người thân & Nhà',
  tocSubtitle: 'Mời người thân, phân quyền & Rời nhà',
  title: 'Mời người thân & quản lý thành viên (Đồng quản lý)',
  description:
    'Mở Nhà của tôi và bấm + Mời người thân để tạo hoặc thu hồi lời mời (mã 8 ký tự hoặc đường dẫn, hạn 7 ngày) cho vai trò Đồng quản lý hoặc Thành viên. Tại Thành viên & Phân quyền, bạn có thể đổi vai trò, Đặt lại mật khẩu tạm và Gỡ khỏi nhà đối với các thành viên khác (tài khoản Chủ hộ đang được bảo vệ khỏi thao tác này).',
  highlights: CO_MANAGER_HOUSEHOLD_HIGHLIGHTS,
  steps: [
    {
      id: 'co-manager-household',
      title: 'Mời người thân, quản lý thành viên và rời nhà',
      summary:
        'Theo dõi danh sách thành viên, quản lý lời mời đang chờ và tự bấm Rời nhà bất kỳ lúc nào hoặc phản hồi khi nhận đề nghị làm Chủ hộ.',
      screenshotSlug: 'household',
      screenshotLabel: 'Màn hình Nhà của tôi · Danh sách thành viên & lời mời',
      screenshotAlt: 'Ảnh chụp màn hình Nhà của tôi hiển thị thành viên và nút mời người thân',
    },
  ],
};

function buildAccountSection(tip: string): GuideSection {
  return {
    id: 'buoc-5-tai-khoan',
    badge: 'Mục 5 · Thông báo & Dữ liệu',
    meta: 'Cài đặt cá nhân',
    tocTitle: 'Thông báo & Quyền dữ liệu',
    tocSubtitle: 'Chuông nhắc, giao diện, xác minh & xuất dữ liệu',
    title: 'Thông báo, giao diện & quyền dữ liệu',
    description:
      'Bật chuông nhắc thuốc trên thiết bị tại biểu tượng chuông Cài đặt thông báo ở góc trên. Tại Tài khoản, bạn đổi nền Sáng / Tối / Theo máy, bật Chữ lớn, thực hiện Xác minh email (chỉ email đã xác minh mới đăng nhập bằng email hoặc nhận link quên mật khẩu hiệu lực 30 phút), dùng Tải dữ liệu của tôi hoặc Tải dữ liệu hồ sơ (tệp ZIP gồm JSON và ảnh cho hồ sơ chưa liên kết tài khoản; hồ sơ liên kết tài khoản người khác chỉ chính người đó tải).',
    steps: [
      {
        id: 'account-settings',
        title: 'Cài đặt giao diện, xác minh email và quyền chủ thể dữ liệu',
        summary:
          'Quản lý nền Sáng / Tối / Theo máy, Chữ lớn, Xác minh email, tải tệp ZIP dữ liệu hoặc Xoá tài khoản ngay trong màn hình Tài khoản.',
        screenshotSlug: 'account',
        screenshotLabel: 'Màn hình Tài khoản · Giao diện, Chữ lớn & Dữ liệu của tôi',
        screenshotAlt: 'Ảnh chụp trang Tài khoản với tuỳ chọn nền giao diện, Chữ lớn và tải dữ liệu',
        tip,
      },
    ],
  };
}

export const OWNER_ACCOUNT_SECTION: GuideSection = buildAccountSection(
  'Lưu ý khi Xoá tài khoản: Chủ hộ của nhà còn người khác cần Trao quyền Chủ hộ trước; Chủ hộ duy nhất trong nhà cần Xoá nhà trước.',
);

export const CO_MANAGER_ACCOUNT_SECTION: GuideSection = buildAccountSection(
  'Lưu ý trước khi Xoá tài khoản hoặc Rời nhà: nếu bạn đang là người giám hộ duy nhất của một hồ sơ dưới 18 tuổi chưa liên kết, cần thêm người giám hộ khác cho hồ sơ đó trước.',
);
