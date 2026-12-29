const MINUTE = 60_000;
export const DAY = 24 * 60 * MINUTE;

const formatters = new Map<string, Intl.DateTimeFormat>();

// Reuses one formatter per timezone because creating them is slow.
const formatterFor = (timezone: string): Intl.DateTimeFormat => {
  const cached = formatters.get(timezone);
  if (cached) return cached;
  const created = new Intl.DateTimeFormat("en-CA", {
    timeZone: timezone, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit",
  });
  formatters.set(timezone, created);
  return created;
};

// Checks a timezone name such as "America/New_York".
export const isTimezone = (value: string): boolean => {
  try {
    return Boolean(formatterFor(value));
  } catch {
    return false;
  }
};

// Returns the local date, weekday and minutes after midnight in a timezone.
export const toLocal = (instant: Date, timezone: string): { date: string; weekday: number; minutes: number } => {
  const parts = Object.fromEntries(formatterFor(timezone).formatToParts(instant).map((part) => [part.type, part.value]));
  const date = `${parts.year}-${parts.month}-${parts.day}`;
  return { date, weekday: weekdayOf(date), minutes: Number(parts.hour) * 60 + Number(parts.minute) };
};

export const weekdayOf = (date: string): number => new Date(`${date}T00:00:00Z`).getUTCDay();

// Returns how many minutes the timezone is ahead of UTC at an instant.
export const offsetMinutes = (instant: Date, timezone: string): number => {
  const local = toLocal(instant, timezone);
  const asUtc = Date.parse(`${local.date}T00:00:00Z`) + local.minutes * MINUTE;
  return Math.round((asUtc - Math.floor(instant.getTime() / MINUTE) * MINUTE) / MINUTE);
};

// Converts a local date and minutes after midnight into a UTC instant.
export const toUtc = (date: string, minutes: number, timezone: string): Date => {
  const guess = Date.parse(`${date}T00:00:00Z`) + minutes * MINUTE;
  const first = guess - offsetMinutes(new Date(guess), timezone) * MINUTE;
  return new Date(guess - offsetMinutes(new Date(first), timezone) * MINUTE);
};

// Moves a YYYY-MM-DD date by whole days.
export const addDays = (date: string, days: number): string =>
  new Date(Date.parse(`${date}T00:00:00Z`) + days * DAY).toISOString().slice(0, 10);

// Returns the UTC start and exclusive end covering local dates from..to.
export const dateRange = (from: string, to: string, timezone: string): { gte: Date; lt: Date } => ({
  gte: toUtc(from, 0, timezone),
  lt: toUtc(addDays(to, 1), 0, timezone),
});

export const today = (timezone: string): string => toLocal(new Date(), timezone).date;

// Turns YYYY-MM-DD into the value Prisma expects for date-only columns.
export const dateOnly = (value: string | null | undefined): Date | null | undefined =>
  value ? new Date(`${value}T00:00:00Z`) : (value as null | undefined);
