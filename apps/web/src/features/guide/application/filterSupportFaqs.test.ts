import { describe, expect, it } from 'vitest';
import type { SupportFaqTopic } from '../domain/supportTypes';
import { filterSupportFaqs } from './filterSupportFaqs';

const SAMPLE_TOPICS: readonly SupportFaqTopic[] = [
  {
    id: 'account',
    title: 'Tài khoản & đăng nhập',
    hint: 'Mật khẩu, email',
    iconSrc: '/images/help-center/topic-account.svg',
    items: [
      {
        id: 'account-forgot',
        question: 'Tôi quên mật khẩu đăng nhập thì lấy lại bằng cách nào?',
        answer: [
          'Tại màn hình Đăng nhập, chọn ',
          { strong: '"Quên mật khẩu"' },
          ' và nhập địa chỉ email đã đăng ký.',
        ],
        defaultOpen: true,
      },
      {
        id: 'account-sync',
        question: 'Tôi có thể dùng cùng một tài khoản trên cả điện thoại và máy tính không?',
        answer: ['Có. Dữ liệu sổ tay gia đình sẽ tự động đồng bộ giữa các thiết bị.'],
      },
    ],
  },
  {
    id: 'meds',
    title: 'Đơn thuốc & nhắc uống thuốc',
    hint: 'Bật thông báo, chỉnh giờ nhắc',
    iconSrc: '/images/help-center/topic-meds.svg',
    items: [
      {
        id: 'meds-undo',
        question: 'Bấm nhầm "Đã dùng" hoặc muốn đổi khung giờ nhắc thuốc thì làm sao?',
        mobileQuestion: 'Bấm nhầm "Đã dùng" hoặc muốn đổi giờ nhắc?',
        answer: ['Bạn có thể chạm lại để hoàn tác hoặc vào ', { strong: 'Nhắc thuốc' }, ' để đổi giờ.'],
        mobileAnswer: [
          'Bấm lại vào liều để hoàn tác; hoặc vào ',
          { strong: 'Hồ sơ → Nhắc thuốc' },
          ' để chỉnh khung giờ và bấm Lưu.',
        ],
      },
      {
        id: 'meds-manual',
        question: 'Tôi có thể ghi nhận đơn thuốc khi không có ảnh chụp đơn không?',
        answer: ['Có. Mở mục ', { strong: 'Nhập tay trực tiếp' }, ' để điền tên thuốc.'],
      },
    ],
  },
];

describe('filterSupportFaqs', () => {
  it('trả về toàn bộ nhóm và câu hỏi khi chọn tất cả và từ khóa rỗng', () => {
    const result = filterSupportFaqs(SAMPLE_TOPICS, 'all', '   ');
    expect(result).toHaveLength(2);
    expect(result[0]?.items).toHaveLength(2);
    expect(result[1]?.items).toHaveLength(2);
  });

  it('lọc đúng một chủ đề khi người dùng chọn thẻ chủ đề', () => {
    const result = filterSupportFaqs(SAMPLE_TOPICS, 'meds', '');
    expect(result).toHaveLength(1);
    expect(result[0]?.id).toBe('meds');
    expect(result[0]?.items).toHaveLength(2);
  });

  it('tìm kiếm không phân biệt hoa thường và dấu tiếng Việt trên cả câu hỏi và câu trả lời', () => {
    const byDiacriticFreeQuestion = filterSupportFaqs(SAMPLE_TOPICS, 'all', 'DON THUOC');
    expect(byDiacriticFreeQuestion.flatMap((topic) => topic.items.map((item) => item.id))).toEqual([
      'meds-manual',
    ]);

    const byStrongAnswer = filterSupportFaqs(SAMPLE_TOPICS, 'all', 'nhap tay truc tiep');
    expect(byStrongAnswer.flatMap((topic) => topic.items.map((item) => item.id))).toEqual(['meds-manual']);

    const byDaDung = filterSupportFaqs(SAMPLE_TOPICS, 'all', 'da dung');
    expect(byDaDung.flatMap((topic) => topic.items.map((item) => item.id))).toEqual(['meds-undo']);
  });

  it('kết hợp lọc theo chủ đề đang chọn và từ khóa cùng lúc', () => {
    const result = filterSupportFaqs(SAMPLE_TOPICS, 'account', 'mat khau');
    expect(result).toHaveLength(1);
    expect(result[0]?.items.map((item) => item.id)).toEqual(['account-forgot']);

    const mismatched = filterSupportFaqs(SAMPLE_TOPICS, 'meds', 'mat khau');
    expect(mismatched).toEqual([]);
  });

  it('trả về mảng rỗng khi không có câu hỏi nào khớp từ khóa', () => {
    expect(filterSupportFaqs(SAMPLE_TOPICS, 'all', 'khong-ton-tai-123')).toEqual([]);
  });

  it('khớp cả chữ đầy đủ bản desktop lẫn chữ rút gọn bản mobile ở câu hỏi và câu trả lời', () => {
    const byMobileQuestion = filterSupportFaqs(SAMPLE_TOPICS, 'all', 'doi gio nhac');
    expect(byMobileQuestion.flatMap((topic) => topic.items.map((item) => item.id))).toEqual(['meds-undo']);

    const byMobileAnswer = filterSupportFaqs(SAMPLE_TOPICS, 'all', 'bam lai vao lieu');
    expect(byMobileAnswer.flatMap((topic) => topic.items.map((item) => item.id))).toEqual(['meds-undo']);

    const byDesktopAnswer = filterSupportFaqs(SAMPLE_TOPICS, 'all', 'cham lai de hoan tac');
    expect(byDesktopAnswer.flatMap((topic) => topic.items.map((item) => item.id))).toEqual(['meds-undo']);
  });
});
