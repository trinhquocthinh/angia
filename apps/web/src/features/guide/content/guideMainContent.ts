import type { GuideHighlight, GuideSection } from '../domain/guideTypes.js';

const PROFILE_FEATURES: readonly GuideHighlight[] = [
  { label: '1. Thuốc đang dùng', detail: 'Liều & buổi uống' },
  { label: '2. Nhắc thuốc', detail: 'Khung giờ & người nhận' },
  { label: '3. Diễn biến chỉ số', detail: 'Huyết áp, đường huyết' },
  { label: '4. Kết quả xét nghiệm', detail: 'Lưu chỉ số theo ngày' },
  { label: '5. Sổ đau nhức', detail: 'Chấm vị trí & ghi chú' },
  { label: '6. Nhiệt độ', detail: 'Đo thân nhiệt & liều dùng khi cần' },
  { label: '7. Lịch tái khám', detail: 'Ngày hẹn theo đơn' },
  { label: '8. Dòng thời gian', detail: 'Tổng hợp sự kiện theo ngày' },
  { label: '9. Tóm tắt đi khám', detail: 'Bản in A4 mang đi khám' },
  { label: '10. Người giám hộ', detail: 'Quản lý người giám hộ hồ sơ trẻ' },
];

const TODAY_SECTION: GuideSection = {
  id: 'buoc-1-hom-nay',
  badge: 'Mục 1 · Thường ngày',
  meta: 'Màn hình mở đầu',
  tocTitle: 'Liều hôm nay',
  tocSubtitle: 'Xem lịch & xác nhận Đã dùng',
  title: 'Liều hôm nay & xác nhận Đã dùng',
  description:
    'Mở mục Hôm nay để xem lịch nhắc thuốc theo từng buổi (Sáng, Trưa, Chiều, Tối) cho Mẹ, Ba, Bà ngoại hoặc Bé An. Khi đã uống thuốc, bấm Đã dùng để ghi nhận mốc thời gian; nếu bấm nhầm có thể chọn Hủy xác nhận.',
  steps: [
    {
      id: 'today-overview',
      title: 'Theo dõi lịch nhắc theo buổi',
      summary:
        'Các buổi thuốc trong ngày được gom theo từng hồ sơ để người chăm sóc chính kiểm tra nhanh trong một màn hình.',
      screenshotSlug: 'today',
      screenshotLabel: 'Màn hình Hôm nay · Lịch nhắc thuốc trong ngày',
      screenshotAlt: 'Ảnh chụp màn hình Hôm nay hiển thị lịch thuốc theo buổi của gia đình',
      tip: 'Mẹo: Khi người thân có tài khoản riêng đã liên kết hồ sơ, họ cũng tự bấm Đã dùng được trên máy của mình.',
    },
  ],
};

const PROFILES_SECTION: GuideSection = {
  id: 'buoc-2-ho-so',
  badge: 'Mục 2 · Hồ sơ gia đình',
  meta: '10 mục theo dõi',
  tocTitle: 'Hồ sơ & 10 mục',
  tocSubtitle: 'Tạo hồ sơ, đồng thuận & chi tiết',
  title: 'Tạo hồ sơ & 10 mục trong Hồ sơ',
  description:
    'Tại mục Hồ sơ, bấm Thêm hồ sơ để nhập tên gọi thân mật và năm sinh cho từng người thân (Mẹ, Ba, Bà ngoại, Bé An), sau đó xác nhận đồng thuận trước khi lưu dữ liệu sức khỏe. Mở từng hồ sơ để truy cập đầy đủ 10 mục bên dưới:',
  highlights: PROFILE_FEATURES,
  steps: [
    {
      id: 'profiles-list',
      title: 'Tạo và quản lý danh sách hồ sơ',
      summary:
        'Bấm Thêm hồ sơ để khởi tạo hồ sơ mới, xác nhận đồng thuận lưu trữ và liên kết tài khoản người thân khi họ tham gia nhà.',
      screenshotSlug: 'profiles',
      screenshotLabel: 'Màn hình Hồ sơ · Danh sách thành viên cần theo dõi',
      screenshotAlt: 'Ảnh chụp danh sách hồ sơ sức khỏe của Gia đình An Gia với nút Thêm hồ sơ',
    },
    {
      id: 'profile-directory',
      title: 'Khám phá 10 mục trong từng Hồ sơ',
      summary:
        'Chọn Xem hồ sơ chi tiết để mở Mục lục sức khỏe với đủ 10 mục riêng cho từng người thân, cùng nút Tóm tắt đi khám khi cần in giấy.',
      screenshotSlug: 'profile-directory',
      screenshotLabel: 'Màn hình Chi tiết hồ sơ · Mục lục sức khỏe 10 mục',
      screenshotAlt: 'Ảnh chụp Mục lục sức khỏe của hồ sơ Mẹ với 10 mục theo dõi',
    },
  ],
};

const DOCUMENTS_SECTION: GuideSection = {
  id: 'buoc-3-giay-to',
  badge: 'Mục 3 · Quy tắc che ảnh (BR-041)',
  meta: 'Xử lý trực tiếp trên máy',
  tocTitle: 'Chụp & tải ảnh giấy tờ',
  tocSubtitle: 'Quy tắc che thông tin cá nhân',
  tocTone: 'warning',
  title: 'Chụp & tải ảnh giấy tờ khám',
  description:
    'Vào Giấy tờ rồi chọn Chụp / chọn ảnh để tải đơn thuốc, phiếu xét nghiệm hoặc ảnh màn hình máy đo. Trước khi gửi lên máy chủ, hãy nắn 4 góc giấy và tô đen che toàn bộ họ tên đầy đủ, số điện thoại, địa chỉ, số CCCD, mã bệnh nhân và mã QR ngay trên trình duyệt.',
  callout: {
    tone: 'warning',
    title: 'Lưu ý quan trọng về quyền riêng tư',
    body: 'Đã tải lên thì không che lại được — che sai thì xóa chứng từ và tải lại.',
    note: 'Chỉ giữ lại phần tên thuốc, liều dùng, ngày khám và chỉ số cần lưu; không để thông tin định danh cá nhân trong ảnh.',
  },
  steps: [
    {
      id: 'upload-document',
      title: 'Chọn hồ sơ, nắn ảnh và che thông tin trên máy',
      summary:
        'Chọn đúng hồ sơ của Mẹ, Ba, Bà ngoại hoặc Bé An, tải ảnh từ máy hoặc máy ảnh, cắt nắn 4 góc và kéo tô đen các vùng chứa thông tin cá nhân trước khi gửi.',
      screenshotSlug: 'upload',
      screenshotLabel: 'Màn hình Chụp / chọn ảnh · Chọn hồ sơ và tải giấy tờ',
      screenshotAlt: 'Ảnh chụp màn hình tải ảnh giấy tờ với lựa chọn hồ sơ và công cụ tải ảnh',
    },
    {
      id: 'review-queue',
      title: 'Đối chiếu và phê duyệt trong Hàng chờ',
      summary:
        'Sau khi ảnh được trích xuất nội dung, mở Hàng chờ trong mục Giấy tờ để kiểm tra lại từng dòng thuốc, ngày khám hoặc chỉ số rồi bấm lưu vào hồ sơ.',
      screenshotSlug: 'review',
      screenshotLabel: 'Màn hình Giấy tờ · Hàng chờ đối chiếu chứng từ',
      screenshotAlt: 'Ảnh chụp Hàng chờ giấy tờ hiển thị các chứng từ chờ đối chiếu của gia đình',
    },
  ],
};

const OWNER_HOUSEHOLD_SECTION: GuideSection = {
  id: 'buoc-4-nha',
  badge: 'Mục 4 · Quản lý Nhà & Chủ hộ',
  meta: 'Quyền Chủ hộ',
  tocTitle: 'Mời người thân & Nhà',
  tocSubtitle: 'Thành viên, trao quyền Chủ hộ & xoá nhà',
  title: 'Mời người thân & quản lý Nhà (Chủ hộ)',
  description:
    'Mở Nhà của tôi và bấm + Mời người thân để tạo mã mời 8 ký tự hoặc đường dẫn mời cho Đồng quản lý (cùng quản lý hồ sơ, duyệt giấy tờ) hay Thành viên (chỉ xem hồ sơ của mình và bấm Đã dùng). Với vai trò Chủ hộ, bạn còn có thể đổi vai trò, gỡ thành viên, đặt lại mật khẩu tạm, trao quyền Chủ hộ cho Đồng quản lý khác hoặc yêu cầu xoá nhà khi cần.',
  steps: [
    {
      id: 'owner-household',
      title: 'Quản lý thành viên và quyền Chủ hộ',
      summary:
        'Theo dõi danh sách thành viên trong nhà, tạo hoặc huỷ lời mời đang chờ và thực hiện các thao tác quản trị dành riêng cho Chủ hộ.',
      screenshotSlug: 'household',
      screenshotLabel: 'Màn hình Nhà của tôi · Thành viên & quyền Chủ hộ',
      screenshotAlt: 'Ảnh chụp màn hình Nhà của tôi với danh sách thành viên và nút mời người thân',
    },
  ],
};

const CO_MANAGER_HOUSEHOLD_SECTION: GuideSection = {
  id: 'buoc-4-nha',
  badge: 'Mục 4 · Quản lý Nhà',
  meta: 'Quyền Đồng quản lý',
  tocTitle: 'Mời người thân & Nhà',
  tocSubtitle: 'Tạo mã mời & xem danh sách thành viên',
  title: 'Mời người thân & danh sách thành viên',
  description:
    'Mở Nhà của tôi và bấm + Mời người thân để tạo mã mời 8 ký tự hoặc đường dẫn mời cho người thân với vai trò Đồng quản lý hoặc Thành viên. Bạn có thể xem danh sách thành viên, quản lý lời mời và hỗ trợ đặt lại mật khẩu tạm cho Thành viên trong nhà.',
  steps: [
    {
      id: 'co-manager-household',
      title: 'Mời thêm người thân vào Nhà',
      summary:
        'Tạo mã mời cho từng người thân và theo dõi danh sách thành viên đang cùng tham gia sổ tay chăm sóc của gia đình.',
      screenshotSlug: 'household',
      screenshotLabel: 'Màn hình Nhà của tôi · Danh sách thành viên & lời mời',
      screenshotAlt: 'Ảnh chụp màn hình Nhà của tôi hiển thị thành viên và nút mời người thân',
    },
  ],
};

const ACCOUNT_SECTION: GuideSection = {
  id: 'buoc-5-tai-khoan',
  badge: 'Mục 5 · Thông báo & Dữ liệu',
  meta: 'Cài đặt cá nhân',
  tocTitle: 'Thông báo & Quyền dữ liệu',
  tocSubtitle: 'Chuông nhắc, giao diện, xuất & xoá dữ liệu',
  title: 'Thông báo, giao diện & quyền dữ liệu',
  description:
    'Bật thông báo nhắc thuốc trên thiết bị tại biểu tượng chuông ở thanh trên cùng. Trong trang Tài khoản, bạn có thể đổi nền Sáng / Tối / Theo máy, bật Chữ lớn để đọc rõ hơn, cập nhật email xác minh, tải bản sao dữ liệu của mình (tệp ZIP gồm JSON và ảnh) hoặc xoá tài khoản bất cứ lúc nào.',
  steps: [
    {
      id: 'account-settings',
      title: 'Cài đặt giao diện, cỡ chữ và quyền chủ thể dữ liệu',
      summary:
        'Quản lý email, mật khẩu, nền sáng/tối, Chữ lớn và các quyền tải về hoặc xoá dữ liệu ngay trong màn hình Tài khoản.',
      screenshotSlug: 'account',
      screenshotLabel: 'Màn hình Tài khoản · Giao diện, Chữ lớn & Dữ liệu của tôi',
      screenshotAlt: 'Ảnh chụp trang Tài khoản với tuỳ chọn nền giao diện, Chữ lớn và tải dữ liệu',
    },
  ],
};

export const OWNER_SECTIONS: readonly GuideSection[] = [
  TODAY_SECTION,
  PROFILES_SECTION,
  DOCUMENTS_SECTION,
  OWNER_HOUSEHOLD_SECTION,
  ACCOUNT_SECTION,
];

export const CO_MANAGER_SECTIONS: readonly GuideSection[] = [
  TODAY_SECTION,
  PROFILES_SECTION,
  DOCUMENTS_SECTION,
  CO_MANAGER_HOUSEHOLD_SECTION,
  ACCOUNT_SECTION,
];
