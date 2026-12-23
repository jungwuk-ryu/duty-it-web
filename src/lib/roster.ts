import { eventDays, gapBetween, momentOf, USUAL_SHIFTS, type EventBadge } from "./event-schedule";
import { durationText } from "./job-brief/shift";
import { addDays, isWeekend } from "./korean-day";
import type { Event } from "./schemas/event";

// A month of events, and one's own shifts to hold them against. Runs in the browser,
// where the shifts stay.

/** What one works on a day, as a duty roster has it. */
export const DUTIES = ["day", "evening", "night", "office", "off"] as const;
export type Duty = (typeof DUTIES)[number];

export const DUTY_LABELS: Record<Duty, { code: string; name: string }> = {
  day: { code: "D", name: "데이" }, evening: { code: "E", name: "이브닝" }, night: { code: "N", name: "나이트" },
  office: { code: "상근", name: "상근" }, off: { code: "OFF", name: "오프" },
};

/** One's own shifts by day. */
export type Roster = Readonly<Record<string, Duty>>;

/** What was kept, without what is past: last night's shift still counts this morning. */
export function parseRoster(text: string, today: string): Roster {
  let kept: unknown;
  try { kept = JSON.parse(text); } catch { return {}; }
  if (typeof kept !== "object" || kept == null) return {};
  const yesterday = addDays(today, -1);
  return Object.fromEntries(Object.entries(kept).filter(
    (entry): entry is [string, Duty] => /^\d{4}-\d{2}-\d{2}$/.test(entry[0]) && entry[0] >= yesterday && DUTIES.includes(entry[1] as Duty),
  ));
}

/** Office hours on weekdays, for those who work or study by the week. */
export function fillOfficeWeeks(from: string, days: number): Roster {
  return Object.fromEntries(Array.from({ length: days }, (_, index) => addDays(from, index)).map((day) => [day, isWeekend(day) ? "off" : "office"] as const));
}

/** What has to fit between one's shifts. */
export type RosterTimes = {
  /** Every day it takes place; of one that runs for weeks only the first. Empty when it has none. */
  days: string[];
  /** Whether it goes on for weeks. */
  isLong: boolean;
  /** Minutes from midnight, for an event of one day. */
  start: number | null;
  end: number | null;
};

export function rosterTimes(event: Pick<Event, "startAt" | "endAt">): RosterTimes {
  const start = momentOf(event.startAt);
  const days = eventDays(event);
  const isLong = start != null && days.length === 0;
  const isOneDay = days.length === 1;
  const hasEnd = event.startAt != null && event.endAt != null && event.endAt > event.startAt;
  return {
    days: isLong ? [start.day] : days, isLong,
    start: isOneDay ? start!.minute : null, end: isOneDay && hasEnd ? momentOf(event.endAt)!.minute : null,
  };
}

/** An event as the roster shows it. */
export type RosterEvent = RosterTimes & {
  id: number;
  title: string;
  type: string;
  host: string;
  /** `13:00 – 17:00`, `3일 동안`, `약 1년 동안` */
  time: string | null;
  /** The last day to apply. */
  deadline: string | null;
  badge: EventBadge;
  /** Whether one can still apply. Null when nobody knows. */
  isOpen: boolean | null;
};

/** What a day has: the events that start on it, those under way, and those one can apply for only until then. */
export type RosterDay = { on: RosterEvent[]; ongoing: RosterEvent[]; closing: RosterEvent[] };

export function groupByDay(events: readonly RosterEvent[]): Map<string, RosterDay> {
  const days = new Map<string, RosterDay>();
  const at = (day: string) => {
    const known = days.get(day) ?? { on: [], ongoing: [], closing: [] };
    days.set(day, known);
    return known;
  };
  for (const event of events) {
    event.days.forEach((day, index) => at(day)[index === 0 ? "on" : "ongoing"].push(event));
    if (event.deadline != null && event.isOpen) at(event.deadline).closing.push(event);
  }
  return days;
}

export type RosterFit = {
  /** Null when it takes a closer look. */
  fits: boolean | null;
  text: string;
};

const HOURS = Object.fromEntries(USUAL_SHIFTS.filter(({ isLastNight }) => !isLastNight).map((shift) => [shift.name, shift]));
const LAST_NIGHT = USUAL_SHIFTS.find(({ isLastNight }) => isLastNight)!;

/** Whether one can go to an event with these shifts. Null while the days it is on are blank. */
export function fitRoster({ days, isLong, start, end }: RosterTimes, roster: Roster): RosterFit | null {
  if (days.length === 0 || isLong) return null;
  if (days.length > 1) {
    const working = days.filter((day) => roster[day] != null && roster[day] !== "off").length;
    if (working > 0) return { fits: false, text: working === days.length ? `${working}일 모두 근무예요` : `${days.length}일 중 ${working}일이 근무예요` };
    return days.every((day) => roster[day] === "off") ? { fits: true, text: `${days.length}일 모두 오프예요` } : null;
  }

  const [day] = days;
  const duty = roster[day];
  if (duty == null) return null;
  const cameOffNight = roster[addDays(day, -1)] === "night";
  if (start == null) return duty === "off" ? { fits: true, text: "오프예요" } : { fits: null, text: "시간을 확인해 보세요" };

  const sinceNight = cameOffNight ? gapBetween({ start, end }, LAST_NIGHT) : undefined;
  if (sinceNight === null) return { fits: false, text: "전날 나이트와 겹쳐요" };
  const afterNight = sinceNight && (sinceNight.minutes > 0 ? `나이트 퇴근 ${durationText(sinceNight.minutes)} 뒤 시작해요` : "나이트 퇴근하면 바로 시작해요");
  if (duty === "off") return { fits: true, text: afterNight ?? "오프예요" };

  const { name } = DUTY_LABELS[duty];
  const gap = gapBetween({ start, end }, HOURS[name]);
  if (gap === undefined) return { fits: null, text: "끝나는 시각을 확인해 보세요" };
  if (gap === null) return { fits: false, text: `${name} 근무와 겹쳐요` };
  // The hours are free, but they are the ones to sleep in.
  if (cameOffNight && duty === "night") return { fits: null, text: "나이트 사이라 쉴 시간을 따져 보세요" };
  const wait = gap.minutes > 0 && durationText(gap.minutes);
  return {
    fits: true,
    text: gap.first === "shift" ? (wait ? `${name} 퇴근 ${wait} 뒤 시작해요` : `${name} 퇴근하면 바로 시작해요`)
      : wait ? `끝나고 ${wait} 뒤 ${name} 출근이에요` : `끝나면 바로 ${name} 출근이에요`,
  };
}

/** The events one can go to and still apply for, the soonest first. */
export function eventsThatFit(events: readonly RosterEvent[], roster: Roster): { event: RosterEvent; fit: RosterFit }[] {
  return events
    .flatMap((event) => {
      const fit = event.isOpen === false ? null : fitRoster(event, roster);
      return fit?.fits ? [{ event, fit }] : [];
    })
    .sort((a, b) => a.event.days[0].localeCompare(b.event.days[0]) || (a.event.start ?? 0) - (b.event.start ?? 0));
}
