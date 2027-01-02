import { addDays, daysBetween, mondayOf, monthDay, weekdayLetter } from "./korean-day";
import { clockTime, DAY_MINUTES } from "./job-brief/shift";

/** One kind of work, or of rest, and the days it is on. Wards have letters and hours of their own. */
export type SharedDuty = {
  kind: string;
  letter: string | null;
  name: string | null;
  /** Minutes from midnight. An `endMinute` up to the start is on the next day. */
  startMinute: number | null;
  endMinute: number | null;
  /** Only a part of the day is off. */
  partial: boolean;
  /** Off after a night shift: free from here on, once slept. */
  freeFromMinute: number | null;
  dates: string[];
};

/** What somebody's roster link shows, from `from` on. */
export type DutyLink = {
  ownerName: string;
  from: string;
  to: string;
  duties: SharedDuty[];
  /** Sleep after a night shift, where its owner shows it. An end past 1440 is on the next day. */
  sleeps: { startMinute: number; endMinute: number; dates: string[] }[];
  today: string;
};

export type DutyTone = "day" | "evening" | "night" | "off" | "office";
const TONES: Readonly<Record<string, DutyTone>> = { DAY: "day", EVENING: "evening", NIGHT: "night", OFF: "off", LEAVE: "off" };
const ORDER = ["DAY", "EVENING", "NIGHT", "EDUCATION", "CALL"];

/** Its color. Kinds there is none for, such as a training or one yet to come, are gray. */
export const toneOf = ({ kind }: SharedDuty): DutyTone => TONES[kind] ?? "office";
const isOff = (duty: SharedDuty) => toneOf(duty) === "off";

/** What stands in the calendar: the ward's own letter. */
export function letterOf(duty: SharedDuty): string {
  if (isOff(duty)) return duty.kind === "LEAVE" ? "휴가" : "오프";
  return duty.letter || duty.name?.slice(0, 2) || "?";
}

function nameOf(duty: SharedDuty): string {
  if (isOff(duty)) return duty.kind === "LEAVE" ? "휴가" : "쉬는 날";
  return duty.name || letterOf(duty);
}

function hoursOf({ startMinute, endMinute }: SharedDuty, nextDay = "다음 날 "): string | null {
  if (startMinute == null || endMinute == null) return null;
  return `${clockTime(startMinute)} ~ ${endMinute <= startMinute ? nextDay : ""}${clockTime(endMinute)}`;
}

function restOf({ freeFromMinute, partial }: SharedDuty): string {
  if (freeFromMinute != null) return freeFromMinute < DAY_MINUTES ? `${clockTime(freeFromMinute)}부터 비어요` : "자는 날이에요";
  return partial ? "하루 중 일부만 쉬어요" : "종일 쉬어요";
}

export function dutyByDay({ duties }: DutyLink): ReadonlyMap<string, SharedDuty> {
  return new Map(duties.flatMap((duty) => duty.dates.map((date) => [date, duty] as const)));
}

export type DutyMonth = {
  title: string;
  /** Empty places before the first, in weeks from Monday on. */
  lead: number;
  days: { day: string; isShown: boolean }[];
  isEmpty: boolean;
};

/** The months the link reaches over, each from its first day to its last. */
export function getDutyMonths(link: DutyLink): DutyMonth[] {
  const months: DutyMonth[] = [];
  for (let first = `${link.from.slice(0, 7)}-01`; first <= link.to;) {
    const next = `${addDays(first, 31).slice(0, 7)}-01`;
    months.push({
      title: `${Number(first.slice(5, 7))}월`,
      lead: daysBetween(mondayOf(first), first),
      days: Array.from({ length: daysBetween(first, next) }, (_, index) => addDays(first, index))
        .map((day) => ({ day, isShown: day >= link.from && day <= link.to })),
      isEmpty: !link.duties.some(({ dates }) => dates.some((date) => date >= first && date < next)),
    });
    first = next;
  }
  return months;
}

/** What is on, in words for somebody who has never read a roster. A day without a duty is not called a day off. */
export function describeDuty(duty: SharedDuty | undefined): { name: string; hours: string | null } {
  if (!duty) return { name: "아직 근무가 없어요", hours: null };
  return { name: nameOf(duty), hours: isOff(duty) ? restOf(duty) : hoursOf(duty) };
}

export function sleepText({ sleeps }: DutyLink, day: string): string | null {
  const sleep = sleeps.find(({ dates }) => dates.includes(day));
  return sleep ? `${clockTime(sleep.startMinute)} ~ ${sleep.endMinute > DAY_MINUTES ? "다음 날 " : ""}${clockTime(sleep.endMinute)}에는 자요` : null;
}

/** `오늘, 1월 6일 (수)` */
export function whenText(day: string, today: string): string {
  return `${day === today ? "오늘, " : ""}${monthDay(day)} (${weekdayLetter(day)})`;
}

/** How to read the letters, once each, in the order of a day. */
export function getLegend({ duties }: DutyLink): { duty: SharedDuty; letter: string; name: string; hours: string | null }[] {
  const rank = ({ kind }: SharedDuty) => (ORDER.indexOf(kind) + ORDER.length + 1) % (ORDER.length + 1);
  const legend = duties.filter((duty) => !isOff(duty))
    .sort((a, b) => rank(a) - rank(b) || (a.startMinute ?? 0) - (b.startMinute ?? 0))
    .map((duty) => ({ duty, letter: letterOf(duty), name: nameOf(duty), hours: hoursOf(duty, "") }));
  return legend.filter(({ letter, name, hours }, index) => legend.findIndex((other) => other.letter === letter && other.name === name && other.hours === hours) === index);
}
