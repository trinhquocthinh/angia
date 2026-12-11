import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import type { ProfileListItem } from '@src/features/profiles/application/ports';
import { buildDayTimeline, summarizeDay } from '../domain/summarizeDoseWeek';
import { emptyDoseWeek, sampleDoseWeek, session } from '../application/todayTestFixture.test-helper';
import { DaySummaryBar } from './DaySummaryBar';
import { EmptyDayCard } from './EmptyDayCard';
import { EmptyWeekCard } from './EmptyWeekCard';
import { TimelineSlotCard } from './TimelineSlotCard';
import { TodayHeader } from './TodayHeader';
import { WeekStrip } from './WeekStrip';

vi.mock('@tanstack/react-router', () => ({
  Link: ({
    children,
    to,
    search,
    params,
  }: {
    children: ReactNode;
    to: string;
    search?: { view?: string };
    params?: { profileId?: string };
  }) => {
    const base = params?.profileId ? to.replace('$profileId', params.profileId) : to;
    const query = search?.view ? `?view=${search.view}` : '';
    return <a href={`${base}${query}`}>{children}</a>;
  },
}));

describe('Trình bày màn Liều trong tuần (SPEC-089)', () => {
  it('SPEC-089: ngày có liều hiện tóm tắt số đếm cả nhà và từng người, không progressbar, không phần trăm', () => {
    const day = sampleDoseWeek.days[0]!;
    const summary = summarizeDay(day);
    const html = renderToStaticMarkup(
      <DaySummaryBar day={day} summary={summary} isToday main planned={false} />,
    );
    expect(html).toContain('Đã dùng 2 · Chưa dùng 5');
    expect(html).toContain('Mẹ');
    expect(html).toContain('Đã dùng 1 · Chưa dùng 1');
    expect(html).toContain('Bà ngoại');
    expect(html).toContain('Đã dùng 0 · Chưa dùng 1');
    expect(html).toContain('Ba');
    expect(html).toContain('Đã dùng 0 · Chưa dùng 2');
    expect(html).not.toContain('progressbar');
    expect(html).not.toContain('%');
  });

  it('SPEC-089: dải 7 ngày đánh dấu hôm nay và ngày không có liều có biểu tượng + chữ Không có liều', () => {
    const html = renderToStaticMarkup(
      <WeekStrip
        week={sampleDoseWeek}
        selectedDate="2026-12-07"
        isCurrentWeek
        onSelectDate={() => undefined}
        onPrevWeek={() => undefined}
        onNextWeek={() => undefined}
        onGoToday={() => undefined}
      />,
    );
    expect(html).toContain('07/12 – 13/12/2026');
    expect(html).toContain('Hôm nay');
    expect(html).toContain('Tuần trước');
    expect(html).toContain('Tuần sau');
    expect(html).toContain('week-empty-day.svg');
    expect(html).toContain('Không có liều');
    expect(html).not.toContain('progressbar');
  });

  it('SPEC-089: dòng thời gian chỉ hiện nút Đã dùng / Hủy xác nhận theo canConfirm / canUndo, ngày tới không có nhãn dự kiến hay nút', () => {
    const client = new QueryClient();
    const todayBlocks = buildDayTimeline(sampleDoseWeek.days[0]!);
    const morningHtml = renderToStaticMarkup(
      <QueryClientProvider client={client}>
        <TimelineSlotCard block={todayBlocks[0]!} session={session} isNextSlot={false} />
      </QueryClientProvider>,
    );
    expect(morningHtml).toContain('Sáng');
    expect(morningHtml).toContain('07:00 – 07:30');
    expect(morningHtml).toContain('Amlodipin');
    expect(morningHtml).toContain('Đã dùng · Mẹ · 07:12');
    expect(morningHtml).toContain('Hủy xác nhận');
    expect(morningHtml).not.toContain('>Đã dùng</button>');

    const noonHtml = renderToStaticMarkup(
      <QueryClientProvider client={client}>
        <TimelineSlotCard block={todayBlocks[1]!} session={session} isNextSlot />
      </QueryClientProvider>,
    );
    expect(noonHtml).toContain('Bà ngoại');
    expect(noonHtml).toContain('Vitamin D3');
    expect(noonHtml).toContain('Chưa dùng');
    expect(noonHtml).toContain('>Đã dùng</button>');

    const futureBlocks = buildDayTimeline(sampleDoseWeek.days[1]!);
    const futureHtml = renderToStaticMarkup(
      <QueryClientProvider client={client}>
        <TimelineSlotCard block={futureBlocks[0]!} session={session} isNextSlot={false} />
      </QueryClientProvider>,
    );
    expect(futureHtml).toContain('Amlodipin');
    expect(futureHtml).not.toContain('Chưa dùng');
    expect(futureHtml).not.toContain('dự kiến');
    expect(futureHtml).not.toContain('>Đã dùng</button>');
    expect(futureHtml).not.toContain('Hủy xác nhận');
    expect(futureHtml).not.toContain('Bà ngoại');
    client.clear();
  });

  it('SPEC-089: ngày không có liều hiện thẻ trống thân thiện và nút về hôm nay', () => {
    const html = renderToStaticMarkup(
      <EmptyDayCard date="2026-12-13" today="2026-12-07" main onGoToday={() => undefined} />,
    );
    expect(html).toContain('Không có liều nào trong ngày này');
    expect(html).toContain('Chủ nhật, 13/12/2026');
    expect(html).toContain('Về hôm nay');
    expect(html).toContain('week-empty-clock.svg');
  });

  it('SPEC-089/BR-033/BR-092: hôm nay trống nhưng có ngày tới có liều thì báo ngày bắt đầu kế tiếp và nút xem ngày đó', () => {
    const html = renderToStaticMarkup(
      <EmptyDayCard
        date="2026-12-07"
        today="2026-12-07"
        main
        nextScheduledDay={{ date: '2026-12-08', slotCount: 2 }}
        onSelectDate={() => undefined}
        onGoToday={() => undefined}
      />,
    );
    expect(html).toContain('Hôm nay không còn khung giờ nhắc thuốc nào.');
    expect(html).toContain('Thứ 3, 08/12/2026');
    expect(html).toContain('(2 buổi)');
    expect(html).toContain('Xem lịch Thứ 3, 08/12 (2 buổi)');
    expect(html).not.toContain('%');
    expect(html).not.toContain('dự kiến');
    expect(html).not.toContain('Chưa uống');
  });

  it('SPEC-079/089: tuần không có liều phân 4 nhánh nút Cài đặt nhắc thuốc theo vai trò và hồ sơ confirmed', () => {
    const confirmedA = {
      id: 'p-lan',
      displayName: 'Mẹ Ngọc Lan',
      birthYear: 1965,
      consentStatus: 'confirmed',
    } as ProfileListItem;
    const confirmedB = {
      id: 'p-tuan',
      displayName: 'Ba Minh Tuấn',
      birthYear: 1962,
      consentStatus: 'confirmed',
    } as ProfileListItem;
    const pendingProfile = {
      id: 'p-pending',
      displayName: 'Bác Hai',
      birthYear: 1958,
      consentStatus: 'pending',
    } as ProfileListItem;

    // Nhánh 1: member luôn đi /my-profile, không lộ /profiles/:id/reminders, không mở Sheet.
    const memberHtml = renderToStaticMarkup(
      <EmptyWeekCard week={emptyDoseWeek} main={false} profiles={[confirmedA, confirmedB]} />,
    );
    expect(memberHtml).toContain('Cài đặt nhắc thuốc');
    expect(memberHtml).toContain('href="/my-profile"');
    expect(memberHtml).not.toContain('/reminders');
    expect(memberHtml).not.toContain('<button');

    // Nhánh 2: main có 0 hồ sơ confirmed (kể cả khi có 1 hồ sơ pending) → /?view=profiles.
    const zeroConfirmedHtml = renderToStaticMarkup(
      <EmptyWeekCard week={emptyDoseWeek} main profiles={[pendingProfile]} />,
    );
    expect(zeroConfirmedHtml).toContain('14/12 – 20/12/2026');
    expect(zeroConfirmedHtml).toContain('href="/?view=profiles"');
    expect(zeroConfirmedHtml).toContain('week-empty-calendar.svg');
    expect(zeroConfirmedHtml).not.toContain('<button');

    // Nhánh 3: main có đúng 1 hồ sơ confirmed (+ 1 hồ sơ pending) → đi thẳng /profiles/:id/reminders.
    const oneConfirmedHtml = renderToStaticMarkup(
      <EmptyWeekCard week={emptyDoseWeek} main profiles={[confirmedA, pendingProfile]} />,
    );
    expect(oneConfirmedHtml).toContain('href="/profiles/p-lan/reminders"');
    expect(oneConfirmedHtml).not.toContain('<button');

    // Nhánh 4: main có ≥ 2 hồ sơ confirmed → nút <button type="button"> mở Sheet chọn hồ sơ.
    const multiConfirmedHtml = renderToStaticMarkup(
      <EmptyWeekCard week={emptyDoseWeek} main profiles={[confirmedA, confirmedB, pendingProfile]} />,
    );
    expect(multiConfirmedHtml).toContain('<button type="button"');
    expect(multiConfirmedHtml).toContain('Cài đặt nhắc thuốc');
    expect(multiConfirmedHtml).not.toContain('href="/?view=profiles"');
  });

  it('SPEC-089: tiêu đề dùng Liều trong tuần và giữ lối quản lý liên kết cho tài khoản liên kết', () => {
    const mainHtml = renderToStaticMarkup(<TodayHeader main />);
    expect(mainHtml).toContain('Liều trong tuần');
    expect(mainHtml).not.toContain('Quản lý liên kết hồ sơ');
    const memberHtml = renderToStaticMarkup(<TodayHeader main={false} />);
    expect(memberHtml).toContain('Liều trong tuần');
    expect(memberHtml).toContain('Quản lý liên kết hồ sơ');
  });
});
