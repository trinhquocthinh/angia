import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ProfileListItem } from '@src/features/profiles/application/ports';
import { ReminderProfilePickerSheet } from './ReminderProfilePickerSheet';

vi.mock('@tanstack/react-router', () => ({
  Link: ({
    children,
    to,
    params,
    className,
  }: {
    children: ReactNode;
    to: string;
    params?: { profileId?: string };
    className?: string;
  }) => {
    const href = params?.profileId ? to.replace('$profileId', params.profileId) : to;
    return (
      <a href={href} className={className}>
        {children}
      </a>
    );
  },
}));

const sampleProfiles: ProfileListItem[] = [
  {
    id: 'p-lan',
    displayName: 'Mẹ Ngọc Lan',
    birthYear: 1965,
    consentStatus: 'confirmed',
    hasLinkedAccount: true,
  } as ProfileListItem,
  {
    id: 'p-an',
    displayName: 'Bé An',
    birthYear: 2018,
    consentStatus: 'confirmed',
    hasLinkedAccount: false,
  } as ProfileListItem,
  {
    id: 'p-no-year',
    displayName: 'Bác Hai',
    birthYear: null,
    consentStatus: 'confirmed',
    hasLinkedAccount: false,
  } as ProfileListItem,
];

afterEach(() => {
  vi.useRealTimers();
});

describe('Sheet chọn hồ sơ cài đặt nhắc thuốc (SPEC-079, SPEC-025)', () => {
  it('SPEC-079/025: hiển thị tiêu đề, phụ đề đầy đủ, danh sách hồ sơ confirmed với link nhắc thuốc và tuổi VN', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-10T00:00:00Z'));
    const html = renderToStaticMarkup(
      <ReminderProfilePickerSheet
        profiles={sampleProfiles}
        hiddenUnconfirmedCount={1}
        onClose={() => undefined}
      />,
    );

    expect(html).toContain('Chọn hồ sơ cài đặt nhắc thuốc');
    expect(html).toContain('Chọn người thân để mở trang cài khung giờ nhắc của hồ sơ đó.');
    expect(html).toContain('href="/profiles/p-lan/reminders"');
    expect(html).toContain('Mẹ Ngọc Lan');
    expect(html).toContain('61 tuổi');
    expect(html).toContain('href="/profiles/p-an/reminders"');
    expect(html).toContain('Bé An');
    expect(html).toContain('8 tuổi');
    expect(html).toContain('href="/profiles/p-no-year/reminders"');
    expect(html).toContain('Bác Hai');
    expect(html).not.toContain('null tuổi');
    expect(html).toContain(
      '1 hồ sơ chưa xác nhận đồng ý nên không hiện ở đây. Bạn có thể hoàn tất đồng ý trong mục Hồ sơ.',
    );
    expect(html).toContain('>Đóng</button>');
  });

  it('SPEC-079/BR-033: ẩn ghi chú khi không có hồ sơ chưa xác nhận và không chứa từ ngữ đánh giá/chẩn đoán', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-10T00:00:00Z'));
    const html = renderToStaticMarkup(
      <ReminderProfilePickerSheet
        profiles={sampleProfiles.slice(0, 2)}
        hiddenUnconfirmedCount={0}
        onClose={() => undefined}
      />,
    );

    expect(html).toContain('Chọn hồ sơ cài đặt nhắc thuốc');
    expect(html).toContain('Mẹ Ngọc Lan');
    expect(html).not.toContain('chưa xác nhận đồng ý nên không hiện ở đây');
    for (const forbidden of [
      'Chưa uống',
      'Bỏ thuốc',
      'tuân thủ',
      'Tốt',
      'Xấu',
      'Bất thường',
      'chẩn đoán',
      'điều trị',
    ]) {
      expect(html).not.toContain(forbidden);
    }
  });
});
