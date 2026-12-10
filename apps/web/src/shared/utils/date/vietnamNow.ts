const VIETNAM_OFFSET_MS = 7 * 60 * 60 * 1000;

export interface VietnamNowInput {
  date: string;
  time: string;
  dateTime: string;
}

// Giờ Việt Nam (UTC+7 cố định, không DST), cắt tới phút để luôn <= hiện tại khi kiểm schema client.
export function vietnamNowInput(now: Date = new Date()): VietnamNowInput {
  const iso = new Date(now.getTime() + VIETNAM_OFFSET_MS).toISOString();
  const date = iso.slice(0, 10);
  const time = iso.slice(11, 16);
  return { date, time, dateTime: `${date}T${time}` };
}
