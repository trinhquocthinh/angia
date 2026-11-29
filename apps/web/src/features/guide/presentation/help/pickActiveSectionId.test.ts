import { describe, expect, it } from 'vitest';
import { pickActiveSectionId, type SectionTop } from './pickActiveSectionId';

const SAMPLE_SECTIONS: readonly SectionTop[] = [
  { id: 'buoc-1-hom-nay', top: 240 },
  { id: 'buoc-2-ho-so', top: 920 },
  { id: 'buoc-3-giay-to', top: 1850 },
  { id: 'buoc-4-nha', top: 2740 },
  { id: 'buoc-5-tai-khoan', top: 3320 },
];

describe('pickActiveSectionId', () => {
  it('TC-866: trả về chuỗi rỗng khi danh sách mục rỗng', () => {
    expect(
      pickActiveSectionId([], {
        viewportHeight: 900,
        scrollY: 0,
        scrollHeight: 1200,
      }),
    ).toBe('');
  });

  it('TC-866: giữ mục đầu tiên khi đang ở đầu trang và mọi mục đều nằm dưới anchorOffset', () => {
    expect(
      pickActiveSectionId(SAMPLE_SECTIONS, {
        viewportHeight: 900,
        scrollY: 0,
        scrollHeight: 4000,
      }),
    ).toBe('buoc-1-hom-nay');
  });

  it('TC-866: chọn mục cuối cùng từ trên xuống có top <= anchorOffset khi đang cuộn giữa trang', () => {
    const scrolled: readonly SectionTop[] = [
      { id: 'buoc-1-hom-nay', top: -1500 },
      { id: 'buoc-2-ho-so', top: -720 },
      { id: 'buoc-3-giay-to', top: 110 },
      { id: 'buoc-4-nha', top: 600 },
      { id: 'buoc-5-tai-khoan', top: 1280 },
    ];

    expect(
      pickActiveSectionId(scrolled, {
        viewportHeight: 900,
        scrollY: 800,
        scrollHeight: 4000,
      }),
    ).toBe('buoc-3-giay-to');
  });

  it('TC-866: nhận đúng biên top === anchorOffset và hỗ trợ anchorOffset tùy chỉnh', () => {
    const sections: readonly SectionTop[] = [
      { id: 'buoc-1-hom-nay', top: -200 },
      { id: 'buoc-2-ho-so', top: 180 },
      { id: 'buoc-3-giay-to', top: 520 },
    ];

    expect(
      pickActiveSectionId(sections, {
        viewportHeight: 900,
        scrollY: 450,
        scrollHeight: 3000,
        anchorOffset: 180,
      }),
    ).toBe('buoc-2-ho-so');
  });

  it('TC-866: khi cuộn chạm đáy trang trên màn hình cao vẫn chọn mục cuối đang hiển thị trong viewport', () => {
    const atBottom: readonly SectionTop[] = [
      { id: 'buoc-1-hom-nay', top: -2600 },
      { id: 'buoc-2-ho-so', top: -1900 },
      { id: 'buoc-3-giay-to', top: -980 },
      { id: 'buoc-4-nha', top: -120 },
      { id: 'buoc-5-tai-khoan', top: 420 },
    ];

    expect(
      pickActiveSectionId(atBottom, {
        viewportHeight: 1080,
        scrollY: 2900,
        scrollHeight: 4000,
      }),
    ).toBe('buoc-5-tai-khoan');
  });

  it('TC-866: trang ngắn nhưng chưa cuộn (scrollY = 0) không nhảy xuống mục cuối', () => {
    const shortPage: readonly SectionTop[] = [
      { id: 'member-profile', top: 220 },
      { id: 'member-today', top: 540 },
      { id: 'member-account', top: 820 },
    ];

    expect(
      pickActiveSectionId(shortPage, {
        viewportHeight: 1200,
        scrollY: 0,
        scrollHeight: 1100,
      }),
    ).toBe('member-profile');
  });
});
