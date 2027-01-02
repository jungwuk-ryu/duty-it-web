import { getKoreanDate } from "./seo-date";

// Days in Korea, written as `2026-12-31`, and how pages say them.

const DAY_MS = 86_400_000;
const LETTERS = "일월화수목금토";

/** Days from today in Korea until `day`, negative once it has passed. */
export function daysUntil(day: string, now = new Date()): number {
  return daysBetween(getKoreanDate(now)!, day);
}

export function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(to) - Date.parse(from)) / DAY_MS);
}

export function addDays(day: string, days: number): string {
  return new Date(Date.parse(day) + days * DAY_MS).toISOString().slice(0, 10);
}

/** `월` */
export function weekdayLetter(day: string): string {
  return LETTERS[new Date(day).getUTCDay()];
}

export function isWeekend(day: string): boolean {
  return [0, 6].includes(new Date(day).getUTCDay());
}

const yearOf = (day: string) => Number(day.slice(0, 4));
/** `1월 6일`, whatever the year. */
export const monthDay = (day: string) => `${Number(day.slice(5, 7))}월 ${Number(day.slice(8, 10))}일`;

/** `12월 11일`, or `2027년 1월 6일` outside this year. */
export function dayText(day: string, now = new Date()): string {
  return yearOf(day) === yearOf(getKoreanDate(now)!) ? monthDay(day) : `${yearOf(day)}년 ${monthDay(day)}`;
}

/** `1월 6일` even early next year, as there is only one to come. For lists, where a year takes room. */
export function nearDayText(day: string, now = new Date()): string {
  const days = daysUntil(day, now);
  return days > 0 && days < 300 ? monthDay(day) : dayText(day, now);
}

/** `1월`, or `2028년 4월` where that is not the next one to come. */
export function nearMonthText(month: string, now = new Date()): string {
  return nearDayText(`${month}-01`, now).replace(/ 1일$/, "");
}

/** `12월 11일 (목)` */
export function dayWithWeekday(day: string, now = new Date(), say = dayText): string {
  return `${say(day, now)} (${weekdayLetter(day)})`;
}

/** The Monday of its week. */
export function mondayOf(day: string): string {
  return addDays(day, -((new Date(day).getUTCDay() + 6) % 7));
}

/** `12월 11일 ~ 12월 20일`, a single day as itself. */
export function periodText(start: string | null, end: string | null, now = new Date()): string | null {
  if (start == null) return end && `${dayText(end, now)}까지`;
  if (end == null || end === start) return dayText(start, now);
  // The year is said once.
  return `${dayText(start, now)} ~ ${yearOf(end) === yearOf(start) ? monthDay(end) : dayText(end, now)}`;
}
