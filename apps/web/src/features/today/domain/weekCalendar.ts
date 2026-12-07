const WEEKDAYS = [
  { full: 'Chủ nhật', short: 'CN' },
  { full: 'Thứ 2', short: 'T2' },
  { full: 'Thứ 3', short: 'T3' },
  { full: 'Thứ 4', short: 'T4' },
  { full: 'Thứ 5', short: 'T5' },
  { full: 'Thứ 6', short: 'T6' },
  { full: 'Thứ 7', short: 'T7' },
] as const;

const vietnamTimeFormatter = new Intl.DateTimeFormat('vi-VN', {
  timeZone: 'Asia/Ho_Chi_Minh',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

function parseIsoDate(isoDate: string): Date {
  const [year = 2026, month = 1, day = 1] = isoDate.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, day));
}

function pad2(value: number): string {
  return String(value).padStart(2, '0');
}

export function shiftIsoDate(isoDate: string, days: number): string {
  const date = parseIsoDate(isoDate);
  date.setUTCDate(date.getUTCDate() + days);
  return `${date.getUTCFullYear()}-${pad2(date.getUTCMonth() + 1)}-${pad2(date.getUTCDate())}`;
}

export function weekdayLabels(isoDate: string): { full: string; short: string } {
  const day = parseIsoDate(isoDate).getUTCDay();
  return WEEKDAYS[day] ?? WEEKDAYS[0];
}

export function formatDayNumber(isoDate: string): string {
  return isoDate.slice(8, 10);
}

export function formatShortVietnameseDate(isoDate: string): string {
  const [, month = '01', day = '01'] = isoDate.split('-');
  return `${weekdayLabels(isoDate).full}, ${day}/${month}`;
}

export function formatFullVietnameseDate(isoDate: string): string {
  const [year = '2026', month = '01', day = '01'] = isoDate.split('-');
  return `${weekdayLabels(isoDate).full}, ${day}/${month}/${year}`;
}

export function formatWeekRange(from: string, to: string): string {
  const [fromYear = '2026', fromMonth = '01', fromDay = '01'] = from.split('-');
  const [toYear = '2026', toMonth = '01', toDay = '01'] = to.split('-');
  if (fromYear === toYear) {
    return `${fromDay}/${fromMonth} – ${toDay}/${toMonth}/${toYear}`;
  }
  return `${fromDay}/${fromMonth}/${fromYear} – ${toDay}/${toMonth}/${toYear}`;
}

export function formatVietnamTime(isoDateTime: string): string {
  return vietnamTimeFormatter.format(new Date(isoDateTime));
}
