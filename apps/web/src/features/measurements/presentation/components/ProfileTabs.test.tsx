import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import type { ReactNode } from 'react';
import { ProfileHealthHeader } from './ProfileHealthHeader';
import { ProfileTabs } from './ProfileTabs';
import type { ProfileListItem, ProfileSession } from '@src/features/profiles/application/ports';

vi.mock('@tanstack/react-router', () => ({
  Link: ({
    children,
    to,
    params,
    search,
    className,
    'aria-current': ariaCurrent,
  }: {
    children: ReactNode;
    to?: string;
    params?: { profileId?: string };
    search?: { section?: string };
    className?: string;
    'aria-current'?: 'page';
  }) => {
    const base = to && params?.profileId ? to.replace('$profileId', params.profileId) : (to ?? '');
    const query = search?.section ? `?section=${search.section}` : '';
    return (
      <a href={base ? `${base}${query}` : undefined} className={className} aria-current={ariaCurrent}>
        {children}
      </a>
    );
  },
}));

const profile = {
  id: 'p',
  displayName: 'Bé An',
  consentStatus: 'confirmed',
  birthYear: null,
  vitalsEnabled: null,
  hasLinkedAccount: false,
} as ProfileListItem;

describe('TC-446 — tab theo độ tuổi', () => {
  it.each([
    [2011, null, false],
    [2010, null, true],
    [null, null, true],
    [2021, true, true],
    [1986, false, true],
  ] as const)('năm sinh %s, bật %s → hiện tab %s', (birthYear, vitalsEnabled, visible) => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-10-29T00:00:00Z'));
    try {
      const html = renderToStaticMarkup(
        <ProfileHealthHeader
          session={{ role: 'member' } as ProfileSession}
          profile={{ ...profile, birthYear, vitalsEnabled }}
          active="medications"
        />,
      );
      expect(html.includes('>Sức khỏe<')).toBe(visible);
      for (const label of ['Thuốc', 'Xét nghiệm', 'Giấy tờ', 'Tái khám']) expect(html).toContain(label);
    } finally {
      vi.useRealTimers();
    }
  });
});

describe('TC-816 — tab Người giám hộ trong thanh tab hồ sơ', () => {
  it('TC-816 — ProfileTabs ẩn tab Người giám hộ theo mặc định, bỏ tab Mục lục và hiện khi showsGuardians=true', () => {
    const hidden = renderToStaticMarkup(<ProfileTabs profileId="p" active="medications" />);
    expect(hidden).not.toContain('Người giám hộ');
    expect(hidden).not.toContain('Mục lục');
    expect(hidden).not.toContain('/images/profile-sections/tab-directory.svg');
    expect(hidden).not.toContain('/profile-card-3d.png');

    const shown = renderToStaticMarkup(
      <ProfileTabs profileId="p" active="guardians" showsVitals={false} showsGuardians />,
    );
    expect(shown).toContain('Người giám hộ');
    expect(shown).toContain('aria-current="page"');
  });

  it.each([
    ['trẻ chưa liên kết + main', { birthYear: 2020, hasLinkedAccount: false }, 'main', true],
    ['trẻ đã liên kết + main', { birthYear: 2020, hasLinkedAccount: true }, 'main', false],
    ['người lớn + main', { birthYear: 1990, hasLinkedAccount: false }, 'main', false],
    ['chưa rõ năm sinh + main', { birthYear: null, hasLinkedAccount: false }, 'main', false],
    ['trẻ chưa liên kết + member', { birthYear: 2020, hasLinkedAccount: false }, 'member', false],
  ] as const)('TC-816 — ProfileHealthHeader (%s) → hiện tab Người giám hộ: %s', (_, patch, role, visible) => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-11-20T00:00:00Z'));
    try {
      const html = renderToStaticMarkup(
        <ProfileHealthHeader
          session={{ role } as ProfileSession}
          profile={{ ...profile, ...patch }}
          active="medications"
        />,
      );
      expect(html.includes('Người giám hộ')).toBe(visible);
    } finally {
      vi.useRealTimers();
    }
  });
});

describe('thanh tab gạch chân và nhóm Thêm', () => {
  it('giữ bốn tab chính trước nhóm mục phụ và bỏ icon', () => {
    const html = renderToStaticMarkup(<ProfileTabs profileId="p" active="health" />);
    const primary = html.split('<details')[0];
    expect(primary).toContain('Sức khỏe');
    expect(primary).toContain('Thuốc');
    expect(primary).toContain('Tái khám');
    expect(primary).toContain('Giấy tờ');
    expect(primary).not.toContain('Dòng thời gian');
    expect(html).toContain('>Thêm<');
    expect(html).not.toContain('<img');
  });

  it('SPEC-081: đổi nhãn nút Thêm thành tên tab phụ đang mở, giữ Thêm khi ở tab chính', () => {
    const pain = renderToStaticMarkup(<ProfileTabs profileId="p" active="pain" />);
    expect(pain).toMatch(/<summary[^>]*data-active="true"[^>]*>Đau nhức</);
    expect(pain).toMatch(/<a[^>]*aria-current="page"[^>]*>Đau nhức</);

    const timeline = renderToStaticMarkup(<ProfileTabs profileId="p" active="timeline" />);
    expect(timeline).toMatch(/<summary[^>]*data-active="true"[^>]*>Dòng thời gian</);

    const guardians = renderToStaticMarkup(<ProfileTabs profileId="p" active="guardians" showsGuardians />);
    expect(guardians).toMatch(/<summary[^>]*data-active="true"[^>]*>Người giám hộ</);

    const meds = renderToStaticMarkup(<ProfileTabs profileId="p" active="medications" />);
    expect(meds).toMatch(/<summary[^>]*data-active="false"[^>]*>Thêm</);
  });

  it('SPEC-081: tên hồ sơ trong h1 liên kết về Tổng quan /profiles/:id và cụm nút đầu hồ sơ xuống dòng không cắt ẩn', () => {
    const html = renderToStaticMarkup(
      <ProfileHealthHeader
        session={{ role: 'main' } as ProfileSession}
        profile={{ ...profile, displayName: 'Mẹ Ngọc Lan' }}
        active="medications"
      />,
    );
    expect(html).toMatch(/<h1[^>]*><a href="\/profiles\/p\/health"[^>]*>Mẹ Ngọc Lan<\/a><\/h1>/);
    expect(html).not.toContain('overflow-x-auto');
  });

  it('đưa Nhiệt độ lên đầu khi ẩn Sức khỏe, không lặp lại trong menu', () => {
    const html = renderToStaticMarkup(
      <ProfileTabs profileId="p" active="temperatures" showsVitals={false} />,
    );
    expect(html.split('<details')[0]).toContain('Nhiệt độ');
    expect(html).not.toContain('Sức khỏe');
    expect(html.match(/Nhiệt độ/g)).toHaveLength(1);
  });
});
