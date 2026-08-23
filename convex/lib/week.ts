const DAY_MS = 24 * 60 * 60 * 1000;

export type WeekWindow = {
  timezone: string;
  nowMs: number;
  nowSec: number;
  weekStartSec: number;
  weekEndSec: number;
  todayStartSec: number;
  todayEndSec: number;
  weekLabel: string;
  todayLabel: string;
};

function partsInZone(
  date: Date,
  timeZone: string,
): { year: number; month: number; day: number; weekday: number } {
  const fmt = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    weekday: "short",
  });
  const map = Object.fromEntries(
    fmt.formatToParts(date).map((part) => [part.type, part.value]),
  );
  const weekdayMap: Record<string, number> = {
    Sun: 0,
    Mon: 1,
    Tue: 2,
    Wed: 3,
    Thu: 4,
    Fri: 5,
    Sat: 6,
  };
  const weekday = weekdayMap[map.weekday ?? ""];
  if (weekday === undefined) {
    throw new Error(`Jour de semaine inconnu: ${map.weekday ?? "?"}`);
  }
  return {
    year: Number(map.year),
    month: Number(map.month),
    day: Number(map.day),
    weekday,
  };
}

function zonedOffsetMs(date: Date, timeZone: string): number {
  const fmt = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  });
  const map = Object.fromEntries(
    fmt.formatToParts(date).map((part) => [part.type, part.value]),
  );
  const asUtc = Date.UTC(
    Number(map.year),
    Number(map.month) - 1,
    Number(map.day),
    Number(map.hour),
    Number(map.minute),
    Number(map.second),
  );
  return asUtc - date.getTime();
}

function zonedMidnightUtcMs(
  year: number,
  month: number,
  day: number,
  timeZone: string,
): number {
  const desiredLocal = Date.UTC(year, month - 1, day, 0, 0, 0);
  let utc = desiredLocal;
  for (let i = 0; i < 3; i += 1) {
    utc = desiredLocal - zonedOffsetMs(new Date(utc), timeZone);
  }
  return utc;
}

export function getWeekWindow(nowMs: number, timeZone: string): WeekWindow {
  const now = new Date(nowMs);
  const today = partsInZone(now, timeZone);
  const daysFromMonday = (today.weekday + 6) % 7;
  const todayStartMs = zonedMidnightUtcMs(today.year, today.month, today.day, timeZone);
  const weekStartMs = todayStartMs - daysFromMonday * DAY_MS;
  const weekEndMs = weekStartMs + 7 * DAY_MS;
  const todayEndMs = todayStartMs + DAY_MS;

  const weekStart = partsInZone(new Date(weekStartMs), timeZone);
  const weekEndInclusive = partsInZone(new Date(weekEndMs - 1), timeZone);

  return {
    timezone: timeZone,
    nowMs,
    nowSec: Math.floor(nowMs / 1000),
    weekStartSec: Math.floor(weekStartMs / 1000),
    weekEndSec: Math.floor(weekEndMs / 1000),
    todayStartSec: Math.floor(todayStartMs / 1000),
    todayEndSec: Math.floor(todayEndMs / 1000),
    weekLabel: `${pad(weekStart.day)}/${pad(weekStart.month)}–${pad(weekEndInclusive.day)}/${pad(weekEndInclusive.month)}`,
    todayLabel: `${pad(today.day)}/${pad(today.month)}/${today.year}`,
  };
}

export function isSameCalendarDay(airingAtSec: number, window: WeekWindow): boolean {
  return airingAtSec >= window.todayStartSec && airingAtSec < window.todayEndSec;
}

function pad(value: number): string {
  return String(value).padStart(2, "0");
}

export function formatAiringAt(airingAtSec: number, timeZone: string): string {
  return new Intl.DateTimeFormat("fr-FR", {
    timeZone,
    weekday: "short",
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(airingAtSec * 1000));
}
