const VIETNAM_DATE_FORMATTER = new Intl.DateTimeFormat('en-US', {
  timeZone: 'Asia/Ho_Chi_Minh',
  month: 'numeric',
  day: 'numeric',
});

const CHRISTMAS_MONTH = 12;
const CHRISTMAS_START_DAY = 1;
const CHRISTMAS_END_DAY = 26;

/** Kiểm tra thời điểm có nằm trong mùa Noel (01/12 đến hết 26/12 theo giờ Việt Nam) hay không. */
export function isChristmasSeason(now: Date = new Date()): boolean {
  if (Number.isNaN(now.getTime())) return false;

  const parts = VIETNAM_DATE_FORMATTER.formatToParts(now);
  const month = Number(parts.find((part) => part.type === 'month')?.value);
  const day = Number(parts.find((part) => part.type === 'day')?.value);

  return month === CHRISTMAS_MONTH && day >= CHRISTMAS_START_DAY && day <= CHRISTMAS_END_DAY;
}
