const SHANGHAI_OFFSET_MS = 8 * 60 * 60 * 1000;

function shanghaiParts(now: Date) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Shanghai",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const value = (type: Intl.DateTimeFormatPartTypes) => Number(parts.find((part) => part.type === type)?.value);
  return { year: value("year"), month: value("month"), day: value("day") };
}

function shanghaiMidnightUtc(year: number, month: number, day: number) {
  return new Date(Date.UTC(year, month - 1, day) - SHANGHAI_OFFSET_MS);
}

export function getShanghaiRanges(now = new Date()) {
  const { year, month, day } = shanghaiParts(now);
  const todayStart = shanghaiMidnightUtc(year, month, day);
  const todayEnd = new Date(todayStart.getTime() + 24 * 60 * 60 * 1000);
  const weekday = new Date(Date.UTC(year, month - 1, day)).getUTCDay();
  const mondayOffset = weekday === 0 ? 6 : weekday - 1;
  const weekStart = new Date(todayStart.getTime() - mondayOffset * 24 * 60 * 60 * 1000);
  const monthStart = shanghaiMidnightUtc(year, month, 1);
  return {
    today: { start: todayStart.toISOString(), end: todayEnd.toISOString() },
    week: { start: weekStart.toISOString(), end: todayEnd.toISOString() },
    month: { start: monthStart.toISOString(), end: todayEnd.toISOString() },
    all: { start: "1970-01-01T00:00:00.000Z", end: todayEnd.toISOString() },
  };
}
