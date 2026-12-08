import type { ComponentProps } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { forbiddenWords } from '@angia/contracts';
import { SUPPORT_FAQ_TOPICS } from '../../content/supportFaqContent';
import { SupportPageView } from './SupportPageView';

vi.mock('@tanstack/react-router', () => ({
  Link: ({ to, ...props }: ComponentProps<'a'> & { to: string }) => <a {...props} href={to} />,
}));

describe('SupportPageView', () => {
  it('hiển thị đủ 5 chủ đề, 14 câu hỏi, liên kết /help, mailto:hotro@famizi.vn và lưu ý ranh giới y khoa', () => {
    const html = renderToStaticMarkup(<SupportPageView />);

    expect(html).toContain('Trung tâm trợ giúp');
    expect(html).toContain('Tất cả (14 câu)');
    for (const topic of SUPPORT_FAQ_TOPICS) {
      expect(html).toContain(topic.title.replace(/&/g, '&amp;'));
      expect(html).toContain(topic.iconSrc);
    }
    expect(html).toContain('href="/help"');
    expect(html).toContain('Mở Hướng dẫn sử dụng');
    expect(html).toContain('href="mailto:hotro@famizi.vn"');
    expect(html).toContain('hotro@famizi.vn');
    expect(html).toContain('AN GEN không thay thế tư vấn của bác sĩ');
    expect(html).toContain('/images/help-center/book-open.svg');
    expect(html).toContain('/images/help-center/message-square.svg');
    expect(html).toContain('/images/help-center/info-circle.svg');
    expect(html).toContain('<details class="support-faq-item" open="">');
  });

  it('lọc câu hỏi theo từ khóa không dấu và hiển thị nút xóa từ khóa', () => {
    const html = renderToStaticMarkup(<SupportPageView initialQuery="ma moi" />);

    expect(html).toContain('Làm sao để mời người thân cùng tham gia Nhà của tôi?');
    expect(html).toContain('aria-label="Xóa từ khóa"');
    expect(html).not.toContain('Tôi quên mật khẩu đăng nhập thì lấy lại bằng cách nào?');
    expect(html).not.toContain('Không tìm thấy câu hỏi phù hợp');
  });

  it('lọc đúng theo chủ đề được chọn', () => {
    const html = renderToStaticMarkup(<SupportPageView initialTopic="privacy" />);

    expect(html).toContain('Ai trong gia đình có thể xem hồ sơ sức khỏe của tôi?');
    expect(html).toContain('Tôi muốn tải bản sao dữ liệu về máy hoặc xóa tài khoản thì vào đâu?');
    expect(html).not.toContain('Tôi quên mật khẩu đăng nhập thì lấy lại bằng cách nào?');
  });

  it('hiển thị bản rút gọn mobile khớp khung 390px song song bản desktop bằng hai span', () => {
    const html = renderToStaticMarkup(<SupportPageView />);

    expect(html).toContain('Tìm nhanh cách dùng tài khoản, hồ sơ gia đình, nhắc thuốc và giấy tờ.');
    expect(html).toContain('<span class="support-text-mobile">Chủ đề hỗ trợ</span>');
    expect(html).toContain('<span class="support-text-mobile">Tất cả</span>');
    expect(html).toContain('<span class="support-text-mobile">3</span>');
    expect(html).toContain('<span class="support-text-mobile">2</span>');
    expect(html).toContain('Có dùng cùng tài khoản trên điện thoại và máy tính không?');
    expect(html).toContain('Muốn tải dữ liệu hoặc xóa tài khoản vào đâu?');
    expect(html).toContain('Xem tài liệu có ảnh chụp màn hình theo từng vai trò.');
    expect(html).toContain('Nhắn đội ngũ AN GEN khi gặp vướng mắc thao tác.');
    expect(html).toContain(
      'Mọi thắc mắc về thuốc, triệu chứng hoặc kết quả xét nghiệm vui lòng trao đổi trực tiếp với bác sĩ.',
    );
  });

  it('lọc câu hỏi theo từ khóa thuộc bản rút gọn mobile', () => {
    const html = renderToStaticMarkup(<SupportPageView initialQuery="doi gio nhac" />);

    expect(html).toContain('Bấm nhầm &quot;Đã dùng&quot; hoặc muốn đổi giờ nhắc?');
    expect(html).not.toContain('Tôi quên mật khẩu đăng nhập thì lấy lại bằng cách nào?');
  });

  it('hiển thị thông báo rỗng cho cả desktop và mobile khi không có câu hỏi phù hợp từ khóa', () => {
    const html = renderToStaticMarkup(<SupportPageView initialQuery="tu-khoa-khong-ton-tai" />);

    expect(html).toContain('Không tìm thấy câu hỏi phù hợp với từ khóa vừa nhập.');
    expect(html).toContain('Không tìm thấy câu hỏi phù hợp. Hãy thử từ khóa ngắn hơn.');
    expect(html).not.toContain('<details');
  });

  it('tuân thủ BR-033: nội dung trang Trung tâm trợ giúp không chứa từ cấm y khoa', () => {
    const text = renderToStaticMarkup(<SupportPageView />)
      .replace(/<[^>]+>/g, ' ')
      .normalize('NFC')
      .toLowerCase();
    const found = forbiddenWords.filter((word) => text.includes(word.normalize('NFC').toLowerCase()));
    expect(found).toEqual([]);
  });
});
