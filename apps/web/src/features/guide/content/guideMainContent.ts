import type { GuideHighlight, GuideSection } from '../domain/guideTypes.js';
import {
  CO_MANAGER_ACCOUNT_SECTION,
  CO_MANAGER_HOUSEHOLD_SECTION,
  OWNER_ACCOUNT_SECTION,
  OWNER_HOUSEHOLD_SECTION,
} from './guideHouseholdAccountContent.js';

const PROFILE_FEATURES: readonly GuideHighlight[] = [
  {
    label: '1. Thuốc đang dùng',
    detail: 'Đợt thuốc hiện hành, dùng lại đơn, nhật ký liều Khi cần & ghi thực tế dùng',
  },
  { label: '2. Nhắc thuốc', detail: 'Khung giờ nhắc theo buổi & người nhận thông báo' },
  { label: '3. Diễn biến sức khỏe', detail: 'Biểu đồ huyết áp, đường huyết (ẩn mặc định dưới 16 tuổi)' },
  {
    label: '4. Kết quả xét nghiệm',
    detail: 'Lưu nguyên văn chỉ số, đơn vị & khoảng tham chiếu in trên phiếu',
  },
  { label: '5. Nhiệt độ', detail: 'Ghi và xem lịch sử đo thân nhiệt (°C) theo ngày' },
  { label: '6. Sổ đau nhức', detail: 'Chọn vùng cơ thể, ghi mức đau 1–10 & bài tập theo dõi' },
  { label: '7. Dòng thời gian', detail: 'Tổng hợp các mốc sự kiện sức khỏe theo ngày' },
  { label: '8. Lịch tái khám', detail: 'Ngày hẹn trên đơn, nhắc trước 2 ngày & đúng ngày hẹn' },
  { label: '9. Giấy tờ khám', detail: 'Tra cứu bản ảnh đã che & xoá chứng từ gốc khi cần' },
  { label: '10. Lịch sử đơn thuốc', detail: 'Xem lịch sử đơn & đối chiếu thuốc thêm, bỏ, đổi liều' },
  { label: '11. Nhập tay trực tiếp', detail: 'Tự ghi đơn thuốc, xét nghiệm hoặc số đo không qua ảnh' },
  { label: '12. Người giám hộ', detail: 'Quản lý 1–2 người giám hộ cho hồ sơ dưới 18 tuổi chưa liên kết' },
];

const TODAY_SECTION: GuideSection = {
  id: 'buoc-1-hom-nay',
  badge: 'Mục 1 · Thường ngày',
  meta: 'Màn hình mở đầu',
  tocTitle: 'Liều trong tuần',
  tocSubtitle: 'Xem lịch & xác nhận Đã dùng',
  title: 'Liều trong tuần & xác nhận Đã dùng',
  description:
    'Mở mục Liều trong tuần để xem lịch thuốc cả tuần của Mẹ, Ba, Bà ngoại và Bé An; chọn một ngày trên dải tuần để xem các buổi (Sáng, Trưa, Chiều, Tối) của ngày đó. Khi đã uống thuốc hôm nay, bấm Đã dùng để ghi nhận cả buổi kèm người xác nhận và thời điểm uống; nếu bấm nhầm có thể chọn Hủy xác nhận ngay trong ngày.',
  steps: [
    {
      id: 'today-overview',
      title: 'Theo dõi lịch thuốc cả tuần',
      summary:
        'Mỗi ngày chỉ hiện những người có liều trong ngày đó, các buổi được gom theo từng hồ sơ để người chăm sóc chính theo dõi nhanh trên một màn hình. Hệ thống chỉ ghi nhận thực tế sử dụng, không chấm điểm mức tuân thủ.',
      screenshotSlug: 'today',
      screenshotLabel: 'Màn hình Liều trong tuần · Lịch thuốc cả tuần',
      screenshotAlt: 'Ảnh chụp màn hình Liều trong tuần hiển thị lịch thuốc theo buổi của gia đình',
      tip: 'Mẹo: Người thân dùng tài khoản riêng đã liên kết hồ sơ cũng tự bấm Đã dùng hoặc Hủy xác nhận trong ngày trên máy của mình.',
    },
  ],
};

const PROFILES_SECTION: GuideSection = {
  id: 'buoc-2-ho-so',
  badge: 'Mục 2 · Hồ sơ gia đình',
  meta: '12 mục theo dõi',
  tocTitle: 'Hồ sơ & 12 mục',
  tocSubtitle: 'Tạo hồ sơ, đồng thuận & 12 mục chi tiết',
  title: 'Tạo hồ sơ & 12 mục trong Hồ sơ',
  description:
    'Tại mục Hồ sơ, bấm Thêm hồ sơ để nhập tên thân mật và năm sinh cho từng người thân (Mẹ, Ba, Bà ngoại, Bé An). Với hồ sơ chưa liên kết, xác nhận cam kết đã hỏi ý kiến người có hồ sơ hoặc người giám hộ; với hồ sơ có tài khoản trong nhà, tạo đường dẫn liên kết (hiệu lực 7 ngày) để chính họ bấm Liên kết và đồng ý. Mở từng hồ sơ để dùng nút Tóm tắt đi khám in A4 và truy cập đủ 12 mục bên dưới:',
  highlights: PROFILE_FEATURES,
  steps: [
    {
      id: 'profiles-list',
      title: 'Tạo hồ sơ, ghi nhận đồng thuận và liên kết tài khoản',
      summary:
        'Bấm Thêm hồ sơ để khởi tạo hồ sơ mới, xác nhận cam kết cho hồ sơ chưa liên kết hoặc gửi đường dẫn liên kết (hiệu lực 7 ngày) để người thân tự bấm Liên kết và đồng ý.',
      screenshotSlug: 'profiles',
      screenshotLabel: 'Màn hình Hồ sơ · Danh sách thành viên cần theo dõi',
      screenshotAlt: 'Ảnh chụp danh sách hồ sơ sức khỏe của Gia đình An Gen với nút Thêm hồ sơ',
    },
    {
      id: 'profile-directory',
      title: 'Khám phá 12 mục trong từng Hồ sơ',
      summary:
        'Bấm vào tên người thân để mở Mục lục sức khỏe với đủ 12 mục riêng cho từng người thân, cùng nút Tóm tắt đi khám in bản A4 mang đi khám.',
      screenshotSlug: 'profile-directory',
      screenshotLabel: 'Màn hình Chi tiết hồ sơ · Mục lục sức khỏe 12 mục',
      screenshotAlt: 'Ảnh chụp Mục lục sức khỏe của hồ sơ Mẹ với 12 mục theo dõi',
    },
  ],
};

const DOCUMENTS_SECTION: GuideSection = {
  id: 'buoc-3-giay-to',
  badge: 'Mục 3 · Quy tắc che ảnh (BR-041)',
  meta: 'Xử lý trực tiếp trên máy',
  tocTitle: 'Chụp & tải ảnh giấy tờ',
  tocSubtitle: 'Nắn giấy, che thông tin & duyệt chứng từ',
  tocTone: 'warning',
  title: 'Chụp & tải ảnh giấy tờ khám',
  description:
    'Vào mục Giấy tờ để tải Đơn thuốc, Xét nghiệm hoặc ảnh Máy đo cá nhân cho hồ sơ đã đồng thuận. Toàn bộ thao tác Nắn giấy và tô đen che thông tin cá nhân diễn ra ngay trên thiết bị trước khi gửi lên máy chủ.',
  callout: {
    tone: 'warning',
    title: 'Lưu ý quan trọng về quyền riêng tư',
    body: 'Đã tải lên thì không che lại được — che sai thì xóa chứng từ và tải lại.',
    note: 'Che kín họ tên đầy đủ, ngày sinh đầy đủ, số điện thoại, địa chỉ, CCCD/BHYT, mã bệnh nhân và mã vạch/QR; chỉ giữ phần tên thuốc, liều dùng, ngày khám và chỉ số cần lưu.',
  },
  steps: [
    {
      id: 'upload-document',
      title: 'Nắn giấy và che thông tin trên thiết bị tại Thêm giấy tờ',
      summary:
        'Tại màn Thêm giấy tờ, chọn hồ sơ đã đồng thuận và giữ mặc định Tự động nhận diện (hoặc chọn Đơn thuốc, Xét nghiệm, Máy đo cá nhân khi các ảnh cùng loại), bấm Nắn giấy kéo 4 góc làm phẳng trên thiết bị, dùng Gợi ý vùng che (xử lý nội bộ, không lưu ảnh) hoặc tự kéo vùng đen che kín họ tên đầy đủ, ngày sinh đầy đủ, số điện thoại, địa chỉ, CCCD/BHYT, mã bệnh nhân, mã vạch/QR; sau đó chọn Gửi tự động nhận diện (tick xác nhận đã kiểm tra bản che) hoặc Tôi tự nhập.',
      screenshotSlug: 'upload',
      screenshotLabel: 'Màn hình Thêm giấy tờ · Chọn hồ sơ, nắn giấy & che ảnh',
      screenshotAlt: 'Ảnh chụp màn hình Thêm giấy tờ với lựa chọn hồ sơ và công cụ xử lý ảnh',
    },
    {
      id: 'review-queue',
      title: 'Kiểm tra và duyệt trong Giấy tờ chờ duyệt',
      summary:
        'Mở Giấy tờ chờ duyệt để kiểm tra ngày ghi trên chứng từ, dòng thuốc, liều dùng hoặc chỉ số trước khi phê duyệt lưu vào hồ sơ. Nếu lỡ che sót thông tin cá nhân, mở chứng từ chọn xoá vĩnh viễn (nhập XOÁ) rồi tải lại bản mới.',
      screenshotSlug: 'review',
      screenshotLabel: 'Màn hình Giấy tờ · Giấy tờ chờ duyệt đối chiếu chứng từ',
      screenshotAlt: 'Ảnh chụp Giấy tờ chờ duyệt hiển thị các chứng từ chờ đối chiếu của gia đình',
    },
  ],
};

export const OWNER_SECTIONS: readonly GuideSection[] = [
  TODAY_SECTION,
  PROFILES_SECTION,
  DOCUMENTS_SECTION,
  OWNER_HOUSEHOLD_SECTION,
  OWNER_ACCOUNT_SECTION,
];

export const CO_MANAGER_SECTIONS: readonly GuideSection[] = [
  TODAY_SECTION,
  PROFILES_SECTION,
  DOCUMENTS_SECTION,
  CO_MANAGER_HOUSEHOLD_SECTION,
  CO_MANAGER_ACCOUNT_SECTION,
];
