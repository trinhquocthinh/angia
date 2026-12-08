import type { SupportFaqTopic, SupportQuickTag } from '../domain/supportTypes';

export const SUPPORT_QUICK_TAGS: readonly SupportQuickTag[] = [
  { label: 'Quên mật khẩu', query: 'mật khẩu' },
  { label: 'Mời người thân', query: 'mã mời' },
  { label: 'Nhắc uống thuốc', query: 'thông báo' },
  { label: 'Che ảnh giấy tờ', query: 'che' },
];

export const SUPPORT_FAQ_TOPICS: readonly SupportFaqTopic[] = [
  {
    id: 'account',
    title: 'Tài khoản & đăng nhập',
    hint: 'Mật khẩu, email, dùng trên nhiều thiết bị',
    iconSrc: '/images/help-center/topic-account.svg',
    items: [
      {
        id: 'account-forgot-password',
        defaultOpen: true,
        question: 'Tôi quên mật khẩu đăng nhập thì lấy lại bằng cách nào?',
        answer: [
          'Tại màn hình Đăng nhập, chọn ',
          { strong: '"Quên mật khẩu"' },
          ' và nhập địa chỉ email đã đăng ký. Hệ thống sẽ gửi liên kết đặt lại mật khẩu về hộp thư trong vài phút; nếu chưa thấy, bạn hãy kiểm tra thêm mục Thư rác (Spam).',
        ],
        mobileAnswer: [
          'Tại màn hình Đăng nhập, chọn ',
          { strong: '"Quên mật khẩu"' },
          ' và nhập email đã đăng ký để nhận liên kết đặt lại mật khẩu.',
        ],
      },
      {
        id: 'account-multi-device',
        question: 'Tôi có thể dùng cùng một tài khoản trên cả điện thoại và máy tính không?',
        mobileQuestion: 'Có dùng cùng tài khoản trên điện thoại và máy tính không?',
        answer: [
          'Có. Bạn chỉ cần đăng nhập bằng cùng email và mật khẩu trên trình duyệt điện thoại hoặc máy tính. Dữ liệu sổ tay gia đình sẽ tự động đồng bộ giữa các thiết bị.',
        ],
        mobileAnswer: ['Có. Đăng nhập bằng cùng email và mật khẩu để đồng bộ dữ liệu gia đình tự động.'],
      },
      {
        id: 'account-security',
        question: 'Cách đổi mật khẩu hoặc cập nhật địa chỉ email tài khoản?',
        answer: [
          'Mở mục ',
          { strong: 'Tài khoản' },
          ' → chọn ',
          { strong: 'Bảo mật & đăng nhập' },
          '. Bạn cần nhập lại mật khẩu hiện tại để xác minh trước khi lưu mật khẩu mới hoặc xác nhận email mới.',
        ],
      },
    ],
  },
  {
    id: 'family',
    title: 'Hồ sơ gia đình & thành viên',
    hint: 'Mã mời 12 ký tự, vai trò, hồ sơ ông bà & trẻ nhỏ',
    iconSrc: '/images/help-center/topic-family.svg',
    items: [
      {
        id: 'family-invite',
        question: 'Làm sao để mời người thân cùng tham gia Nhà của tôi?',
        mobileQuestion: 'Làm sao mời người thân tham gia Nhà của tôi?',
        answer: [
          'Chủ hộ hoặc Đồng quản lý vào mục ',
          { strong: 'Nhà' },
          ', bấm ',
          { strong: '"+ Mời người thân"' },
          ' và chọn vai trò phù hợp. Ứng dụng tạo một mã mời 12 ký tự để bạn gửi cho người thân nhập khi tham gia nhà.',
        ],
        mobileAnswer: [
          'Vào mục ',
          { strong: 'Nhà' },
          ' → bấm ',
          { strong: '"+ Mời người thân"' },
          ' để lấy mã mời 12 ký tự gửi cho người thân.',
        ],
      },
      {
        id: 'family-roles',
        question: 'Sự khác nhau giữa Chủ hộ, Đồng quản lý và Thành viên là gì?',
        answer: [
          'Chủ hộ và Đồng quản lý có thể tạo hồ sơ, tải giấy tờ và thiết lập lịch nhắc cho cả nhà; riêng Chủ hộ có quyền trao quyền chủ hộ hoặc gửi yêu cầu xóa nhà. Thành viên chỉ xem thông tin hồ sơ của mình và bấm xác nhận ',
          { strong: '"Đã dùng"' },
          ' thuốc.',
        ],
      },
      {
        id: 'family-dependents',
        question: 'Làm thế nào để thêm hồ sơ cho ông bà hoặc trẻ nhỏ chưa có điện thoại riêng?',
        mobileQuestion: 'Thêm hồ sơ cho ông bà hoặc trẻ nhỏ chưa có điện thoại?',
        answer: [
          'Vào mục ',
          { strong: 'Hồ sơ' },
          ', bấm ',
          { strong: '"+ Thêm hồ sơ"' },
          ', điền tên thân mật và năm sinh mà không bắt buộc liên kết tài khoản ngay. Với hồ sơ trẻ dưới 16 tuổi, bạn có thể bổ sung mục ',
          { strong: 'Người giám hộ' },
          ' ngay trong trang chi tiết hồ sơ.',
        ],
        mobileAnswer: [
          'Vào ',
          { strong: 'Hồ sơ → + Thêm hồ sơ' },
          ', điền tên thân mật và năm sinh mà chưa cần liên kết tài khoản.',
        ],
      },
    ],
  },
  {
    id: 'meds',
    title: 'Đơn thuốc & nhắc uống thuốc',
    hint: 'Bật thông báo, chỉnh giờ nhắc, nhập tay đơn thuốc',
    iconSrc: '/images/help-center/topic-meds.svg',
    items: [
      {
        id: 'meds-notifications',
        question: 'Vì sao tôi không nhận được thông báo nhắc uống thuốc trên điện thoại?',
        mobileQuestion: 'Vì sao không nhận được thông báo nhắc uống thuốc?',
        answer: [
          'Hãy vào ',
          { strong: 'Tài khoản → Thông báo' },
          ' để kiểm tra công tắc nhận nhắc thuốc đã bật trên thiết bị hiện tại chưa. Đồng thời kiểm tra Cài đặt trình duyệt hoặc điện thoại đã cấp quyền hiển thị thông báo cho AN GEN.',
        ],
        mobileAnswer: [
          'Kiểm tra ',
          { strong: 'Tài khoản → Thông báo' },
          ' đã bật nhắc thuốc và trình duyệt đã cho phép gửi thông báo.',
        ],
      },
      {
        id: 'meds-undo-and-time',
        question: 'Bấm nhầm "Đã dùng" hoặc muốn đổi khung giờ nhắc thuốc thì làm sao?',
        mobileQuestion: 'Bấm nhầm "Đã dùng" hoặc muốn đổi giờ nhắc?',
        answer: [
          'Trong danh sách liều hôm nay, bạn có thể chạm lại vào mục vừa xác nhận để hoàn tác. Để chỉnh giờ nhắc cố định, mở ',
          { strong: 'Hồ sơ' },
          ' của thành viên đó → chọn ',
          { strong: 'Nhắc thuốc' },
          ' → điều chỉnh giờ và bấm ',
          { strong: 'Lưu' },
          '.',
        ],
        mobileAnswer: [
          'Bấm lại vào liều để hoàn tác; hoặc vào ',
          { strong: 'Hồ sơ → Nhắc thuốc' },
          ' để chỉnh khung giờ và bấm Lưu.',
        ],
      },
      {
        id: 'meds-manual-entry',
        question: 'Tôi có thể ghi nhận đơn thuốc khi không có ảnh chụp đơn không?',
        answer: [
          'Có. Trong chi tiết hồ sơ của thành viên, mở mục ',
          { strong: 'Nhập tay trực tiếp' },
          ' để điền tên thuốc, liều lượng, buổi uống và thời gian sử dụng mà không cần tải ảnh đơn thuốc.',
        ],
      },
    ],
  },
  {
    id: 'docs',
    title: 'Tải tài liệu & đọc kết quả xét nghiệm',
    hint: 'Che thông tin trước khi tải lên, kiểm tra bản đọc tự động, lưu nguyên trạng số liệu',
    iconSrc: '/images/help-center/topic-docs.svg',
    items: [
      {
        id: 'docs-redaction',
        question: 'Vì sao cần che họ tên, số điện thoại trên ảnh trước khi tải lên?',
        answer: [
          'Để giảm thiểu thông tin định danh lưu trên ảnh chứng từ, ứng dụng cho phép nắn phẳng 4 góc và bôi che ngay trên máy trước khi tải lên. Lưu ý: sau khi đã tải lên thì không che lại được — nếu che sót, hãy xóa chứng từ đó và tải lại bản đã che kín.',
        ],
        mobileAnswer: [
          'Để giảm thông tin định danh cá nhân lưu trên ảnh. Sau khi đã tải lên sẽ không che lại được — nếu che sót hãy xóa chứng từ và tải lại.',
        ],
      },
      {
        id: 'docs-ocr-review',
        question: 'Thông tin đọc tự động từ ảnh đơn thuốc hoặc phiếu xét nghiệm có sửa lại được không?',
        mobileQuestion: 'Có sửa lại được kết quả đọc tự động từ ảnh không?',
        answer: [
          'Có. Mọi giấy tờ sau khi trích xuất đều đi vào hàng ',
          { strong: 'Chờ duyệt' },
          ' để bạn đối chiếu từng dòng với bản giấy gốc, chỉnh sửa chữ hoặc con số còn lệch rồi mới xác nhận lưu vào hồ sơ.',
        ],
        mobileAnswer: [
          'Có. Kiểm tra và chỉnh sửa từng dòng trong mục ',
          { strong: 'Chờ duyệt' },
          ' trước khi xác nhận lưu vào hồ sơ.',
        ],
      },
      {
        id: 'docs-neutral-storage',
        question: 'AN GEN có tự đánh giá chỉ số xét nghiệm giúp tôi không?',
        answer: [
          'Không. AN GEN chỉ lưu trữ nguyên trạng con số, ngày thực hiện và khoảng tham chiếu ghi trên phiếu để gia đình dễ tra cứu lại theo mốc thời gian và mang theo khi đi khám.',
        ],
      },
    ],
  },
  {
    id: 'privacy',
    title: 'Quyền riêng tư & dữ liệu',
    hint: 'Phạm vi xem hồ sơ trong nhà, xuất bản sao dữ liệu và xóa tài khoản',
    iconSrc: '/images/help-center/topic-privacy.svg',
    items: [
      {
        id: 'privacy-visibility',
        question: 'Ai trong gia đình có thể xem hồ sơ sức khỏe của tôi?',
        mobileQuestion: 'Ai trong nhà xem được hồ sơ của tôi?',
        answer: [
          'Chỉ Chủ hộ, Đồng quản lý (khi hồ sơ đã được ghi nhận đồng thuận) và chính tài khoản liên kết với hồ sơ đó mới xem được dữ liệu. Các Thành viên khác trong nhà không xem được hồ sơ của nhau.',
        ],
        mobileAnswer: [
          'Chỉ Chủ hộ, Đồng quản lý (khi có đồng thuận) và tài khoản liên kết với hồ sơ đó. Thành viên khác không xem được.',
        ],
      },
      {
        id: 'privacy-export-delete',
        question: 'Tôi muốn tải bản sao dữ liệu về máy hoặc xóa tài khoản thì vào đâu?',
        mobileQuestion: 'Muốn tải dữ liệu hoặc xóa tài khoản vào đâu?',
        answer: [
          'Mở mục ',
          { strong: 'Tài khoản → Quyền dữ liệu' },
          '. Tại đây bạn có thể yêu cầu xuất bản sao dữ liệu cá nhân về máy hoặc gửi yêu cầu xóa tài khoản (có thời gian chờ xác nhận để tránh bấm nhầm).',
        ],
        mobileAnswer: [
          'Vào ',
          { strong: 'Tài khoản → Quyền dữ liệu' },
          ' để yêu cầu xuất dữ liệu hoặc xóa tài khoản.',
        ],
      },
    ],
  },
];

export const SUPPORT_TOTAL_FAQ_COUNT = SUPPORT_FAQ_TOPICS.reduce((sum, topic) => sum + topic.items.length, 0);
