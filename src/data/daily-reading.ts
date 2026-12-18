// The shared reading advances at midnight in China, continuously across years.
// User-selected anchor: 2026-12-06 is Chapter 34.
const DAY_MS = 86_400_000;
const CHINA_OFFSET_MS = 8 * 60 * 60 * 1000;
const ANCHOR_DAY = Date.UTC(2026, 11, 6) / DAY_MS;

export function dailyReadingIndex(date = new Date()): number {
  const day = Math.floor((date.getTime() + CHINA_OFFSET_MS) / DAY_MS);
  const index = 33 + day - ANCHOR_DAY;
  return ((index % 81) + 81) % 81;
}

export function dailyReadingDateKey(date = new Date()): string {
  return new Date(date.getTime() + CHINA_OFFSET_MS).toISOString().slice(0, 10);
}

export function nextDailyReadingChange(date = new Date()): number {
  const day = Math.floor((date.getTime() + CHINA_OFFSET_MS) / DAY_MS);
  return (day + 1) * DAY_MS - CHINA_OFFSET_MS;
}

export function dailyReadingDate(date = new Date()): string {
  return date.toLocaleDateString('en-US', {
    year: 'numeric', month: 'long', day: 'numeric', timeZone: 'Asia/Shanghai',
  });
}
