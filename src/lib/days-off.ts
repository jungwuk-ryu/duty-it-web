import { monthDay, weekdayLetter } from "./korean-day";
import { clockTime, DAY_MINUTES } from "./job-brief/shift";

/** A day somebody is off. After a night shift it begins when they have slept. */
export type DayOff = { date: string; freeFromMinute: number | null; partial: boolean };
export type DaysOff = { ownerName: string; daysOff: DayOff[]; today: string };

/** The server looks this many days ahead, from tomorrow on. */
export const DAYS_OFF_AHEAD = 14;

/** How much of the day is free. */
export function freeText({ freeFromMinute, partial }: Omit<DayOff, "date">): string {
  if (freeFromMinute != null) return freeFromMinute < DAY_MINUTES ? `${clockTime(freeFromMinute)}부터` : "자는 날";
  return partial ? "하루 중 일부" : "하루 종일";
}

/** `1월 8일(금), 1월 12일(화, 14:00부터) 중에 언제 볼래?`, to be sent in a chat. */
export function askToMeet(days: readonly DayOff[]): string {
  const said = days.map((day) => ({
    date: monthDay(day.date), weekday: weekdayLetter(day.date),
    from: day.freeFromMinute != null && day.freeFromMinute < DAY_MINUTES ? freeText(day) : null,
  }));
  if (said.length > 1) return `${said.map(({ date, weekday, from }) => `${date}(${weekday}${from ? `, ${from}` : ""})`).join(", ")} 중에 언제 볼래?`;
  return said.map(({ date, weekday, from }) => `${date}(${weekday})${from ? ` ${from}` : "에"} 볼래?`).join("");
}
