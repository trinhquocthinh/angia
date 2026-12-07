import type { TourRole } from './tourRole';

export type TourRouteTarget =
  'today' | 'profiles' | 'profile-features' | 'review' | 'household' | 'member-profile';

export type TourAnchor =
  | 'today-workspace'
  | 'profiles-create'
  | 'profile-directory'
  | 'documents-upload'
  | 'household-invite'
  | 'nav-account'
  | 'self-profile-tabs'
  | 'nav-notifications'
  | null;

export interface TourStep {
  route: TourRouteTarget;
  anchor: TourAnchor;
  title: string;
  body: string;
}

const MAIN_CORE_STEPS: TourStep[] = [
  {
    route: 'today',
    anchor: 'today-workspace',
    title: 'Liều trong tuần',
    body: 'Chọn ngày trên dải tuần để xem các buổi thuốc của từng người thân; bấm Đã dùng cho các liều của hôm nay.',
  },
  {
    route: 'profiles',
    anchor: 'profiles-create',
    title: 'Tạo hồ sơ & đồng thuận',
    body: 'Bấm Thêm hồ sơ hoặc Tạo hồ sơ để lập hồ sơ cho từng người thân, ghi nhận đồng thuận trước khi lưu dữ liệu sức khỏe và liên kết tài khoản.',
  },
  {
    route: 'profile-features',
    anchor: 'profile-directory',
    title: 'Các tính năng trong Hồ sơ',
    body: 'Mỗi hồ sơ có đầy đủ mục: Thuốc đang dùng & Nhắc thuốc, Huyết áp & Đường huyết, Kết quả xét nghiệm, Nhiệt độ, Sổ đau nhức, Lịch tái khám, Dòng thời gian, Tóm tắt đi khám và Người giám hộ.',
  },
  {
    route: 'review',
    anchor: 'documents-upload',
    title: 'Cách chụp & tải ảnh giấy tờ',
    body: 'Bấm Chụp / chọn ảnh để chọn hồ sơ, chụp đơn thuốc hoặc phiếu xét nghiệm, nắn phẳng 4 góc và che thông tin cá nhân ngay trên máy trước khi tải lên, rồi đối chiếu lại trước khi lưu.',
  },
];

const MAIN_ACCOUNT_STEP: TourStep = {
  route: 'today',
  anchor: 'nav-account',
  title: 'Thông báo & Cài đặt tài khoản',
  body: 'Bật thông báo nhắc thuốc ở biểu tượng chuông cạnh bên, đổi nền sáng/tối, cỡ chữ hoặc mở lại trang Hướng dẫn trong menu Tài khoản.',
};

const OWNER_STEPS: TourStep[] = [
  {
    route: 'today',
    anchor: null,
    title: 'Chào mừng Chủ hộ đến với AN GEN',
    body: 'Bạn vừa lập sổ tay chăm sóc cho gia đình. Bấm Tiếp để đi qua từng màn hình chính: tạo hồ sơ, các tính năng trong Hồ sơ, cách chụp ảnh giấy tờ và cách mời thành viên.',
  },
  ...MAIN_CORE_STEPS,
  {
    route: 'household',
    anchor: 'household-invite',
    title: 'Cách mời thành viên',
    body: 'Bấm + Mời người thân, chọn vai trò Đồng quản lý hoặc Thành viên để tạo mã và đường dẫn mời. Chủ hộ còn quản lý danh sách thành viên và quyền Chủ hộ tại đây.',
  },
  MAIN_ACCOUNT_STEP,
];

const CO_MANAGER_STEPS: TourStep[] = [
  {
    route: 'today',
    anchor: null,
    title: 'Chào mừng Đồng quản lý đến với AN GEN',
    body: 'Bạn cùng phụ trách sổ tay chăm sóc sức khỏe của gia đình. Bấm Tiếp để đi qua từng màn hình chính: tạo hồ sơ, các tính năng trong Hồ sơ, cách chụp ảnh giấy tờ và cách mời thành viên.',
  },
  ...MAIN_CORE_STEPS,
  {
    route: 'household',
    anchor: 'household-invite',
    title: 'Cách mời thành viên',
    body: 'Bấm + Mời người thân, chọn vai trò Đồng quản lý hoặc Thành viên để tạo mã và đường dẫn mời, đồng thời xem danh sách thành viên trong nhà.',
  },
  MAIN_ACCOUNT_STEP,
];

const MEMBER_STEPS: TourStep[] = [
  {
    route: 'today',
    anchor: null,
    title: 'Chào mừng đến với AN GEN',
    body: 'Người thân đã mời bạn tham gia sổ tay sức khỏe gia đình. Bấm Tiếp để xem nhanh các màn hình dành cho bạn.',
  },
  {
    route: 'today',
    anchor: 'today-workspace',
    title: 'Liều trong tuần',
    body: 'Chọn ngày trên dải tuần để xem các buổi thuốc của bạn; bấm Đã dùng cho các liều của hôm nay.',
  },
  {
    route: 'member-profile',
    anchor: 'self-profile-tabs',
    title: 'Các tính năng trong Hồ sơ của tôi',
    body: 'Xem Thuốc hôm nay, Lịch tái khám, Dòng thời gian, Huyết áp & Đường huyết, Kết quả xét nghiệm, Nhiệt độ, Sổ đau nhức và tự quản lý quyền đồng thuận của riêng mình.',
  },
  {
    route: 'today',
    anchor: 'nav-notifications',
    title: 'Thông báo & Tài khoản',
    body: 'Bật thông báo trên thiết bị ở biểu tượng chuông và quản lý cài đặt ở menu Tài khoản cạnh bên.',
  },
];

export function tourStepsForRole(role: TourRole): TourStep[] {
  if (role === 'owner') return OWNER_STEPS;
  if (role === 'co_manager') return CO_MANAGER_STEPS;
  return MEMBER_STEPS;
}
