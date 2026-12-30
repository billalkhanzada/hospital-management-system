const cache = new Map<string, Intl.DateTimeFormat>();

// Reuses formatters because creating them is slow.
const format = (value: string | Date, options: Intl.DateTimeFormatOptions, timeZone = "UTC"): string => {
  const key = JSON.stringify(options) + timeZone;
  const formatter = cache.get(key) ?? new Intl.DateTimeFormat("en-GB", { ...options, timeZone });
  cache.set(key, formatter);
  return formatter.format(new Date(value));
};

// Formats date-only values such as a birth date, without timezone shifts.
export const formatDay = (value?: string | null): string => (value ? format(value.slice(0, 10), { day: "numeric", month: "short", year: "numeric" }) : "");
export const formatWeekday = (day: string): string => format(day, { weekday: "short", day: "numeric", month: "short" });
export const formatLongDay = (day: string): string => format(day, { weekday: "long", day: "numeric", month: "long" });
export const formatMonth = (month: string): string => format(`${month}-01`, { month: "long", year: "numeric" });
export const formatTime = (value: string, timeZone: string): string => format(value, { hour: "numeric", minute: "2-digit", hour12: true }, timeZone);
export const formatDateTime = (value: string, timeZone: string): string => format(value, { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit", hour12: true }, timeZone);

// Returns YYYY-MM-DD for an instant in a timezone.
export const localDay = (value: string | Date, timeZone: string): string => new Intl.DateTimeFormat("en-CA", { timeZone }).format(new Date(value));

// Returns minutes after midnight for an instant in a timezone.
export const localMinutes = (value: string | Date, timeZone: string): number => {
  const [hours, minutes] = format(value, { hour: "2-digit", minute: "2-digit", hourCycle: "h23" }, timeZone).split(":").map(Number);
  return (hours ?? 0) * 60 + (minutes ?? 0);
};

export const addDays = (day: string, count: number): string => new Date(Date.parse(day) + count * 86_400_000).toISOString().slice(0, 10);
// Returns the Monday of the week that contains the day.
export const startOfWeek = (day: string): string => addDays(day, -((new Date(day).getUTCDay() + 6) % 7));

export const minutesToTime = (minutes: number): string => `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
export const timeToMinutes = (time: string): number => { const [hours, minutes] = time.split(":").map(Number); return (hours ?? 0) * 60 + (minutes ?? 0); };
// Shows minutes after midnight as 9:00 am.
export const clock = (minutes: number): string => format(new Date(minutes * 60_000), { hour: "numeric", minute: "2-digit", hour12: true });

export const formatMoney = (value: string | number, currency: string): string => new Intl.NumberFormat("en", { style: "currency", currency, currencyDisplay: "code", minimumFractionDigits: 2 }).format(Number(value));
export const formatNumber = (value: number): string => new Intl.NumberFormat("en").format(value);

export const fullName = (person: { firstName: string; lastName: string }): string => `${person.firstName} ${person.lastName}`;
export const initials = (person: { firstName: string; lastName: string }): string => `${person.firstName[0] ?? ""}${person.lastName[0] ?? ""}`.toUpperCase();

export const ageFrom = (birthDate: string): number => {
  const [born, now] = [birthDate.slice(0, 10), new Date().toISOString().slice(0, 10)];
  return Number(now.slice(0, 4)) - Number(born.slice(0, 4)) - (now.slice(5) < born.slice(5) ? 1 : 0);
};

// Turns NO_SHOW into "No show".
export const humanize = (value: string): string => { const words = value.replaceAll("_", " ").toLowerCase(); return words.charAt(0).toUpperCase() + words.slice(1); };
export const formatFileSize = (bytes: number): string => (bytes < 1_048_576 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1_048_576).toFixed(1)} MB`);
