import "server-only";

import { eventDays, eventLength, getEventBadge, getEventStanding, momentOf } from "./event-schedule";
import { compactEventTypeName } from "./event-types";
import { examDaysAhead, type ExamDay } from "./exam-days";
import { clockTime } from "./job-brief/shift";
import { addDays, daysUntil, mondayOf, weekdayLetter } from "./korean-day";
import { objectParticle } from "./job-brief/particle";
import { byDeadline, byNewest, getShiftKind, type MarketJob, type Spread } from "./job-market";
import type { RosterEvent } from "./roster";
import type { Event } from "./schemas/event";
import { WEEKDAYS, type VolunteerProgram, type Weekday } from "./schemas/volunteer";
import { getKoreanDate } from "./seo-date";
import { byRecruitmentEnd } from "./volunteer-market";
import { suitsNurses } from "./volunteer-types";

// What the home page picks for whom. Everything on it comes from what is open today.

/** How many weeks ahead the roster goes. Most events are announced within this time. */
export const ROSTER_WEEKS = 10;

export function toRosterEvent(event: Event, now: Date): RosterEvent {
  const start = momentOf(event.startAt);
  const end = event.endAt && event.startAt && event.endAt > event.startAt ? momentOf(event.endAt) : null;
  const days = eventDays(event);
  const isLong = start != null && days.length === 0;
  const isOneDay = days.length === 1;
  const from = isOneDay ? start!.minute : null;
  const to = isOneDay ? end?.minute ?? null : null;
  return {
    id: event.id, title: event.title, type: compactEventTypeName(event.eventTypeName), host: event.host.name,
    days: isLong ? [start.day] : days, isLong, start: from, end: to,
    time: from != null ? (to != null ? `${clockTime(from)} – ${clockTime(to)}` : `${clockTime(from)}부터`) : days.length > 1 || isLong ? eventLength(event)!.split(" · ")[0] : null,
    deadline: momentOf(event.recruitmentEndAt)?.day ?? null,
    badge: getEventBadge(event, now), isOpen: getEventStanding(event, now).isOpen,
  };
}

export type HomeRoster = {
  today: string;
  /** The Monday it starts from. */
  from: string;
  weeks: number;
  events: RosterEvent[];
  exams: ExamDay[];
  /** Postings that close on a day of the coming week. */
  jobsClosing: Record<string, number>;
  /** Open programs one can do on that day of the week. */
  volunteersOn: Record<Weekday, number>;
};

/** The events of the coming weeks, by day. */
export function getHomeRoster({ events, jobs, programs }: { events: readonly Event[]; jobs: readonly MarketJob[]; programs: readonly VolunteerProgram[] }, now: Date): HomeRoster {
  const today = getKoreanDate(now)!;
  const from = mondayOf(today);
  const last = addDays(from, ROSTER_WEEKS * 7 - 1);
  const isShown = (day: string) => day >= today && day <= last;
  const jobsClosing: Record<string, number> = {};
  for (const { brief: { closing: { date } } } of jobs) if (date && isShown(date) && daysUntil(date, now) <= 7) jobsClosing[date] = (jobsClosing[date] ?? 0) + 1;
  return {
    today, from, weeks: ROSTER_WEEKS,
    events: events.map((event) => toRosterEvent(event, now))
      .filter(({ days, deadline, isOpen }) => days.some(isShown) || (isOpen && deadline != null && isShown(deadline)))
      .sort((a, b) => (a.start ?? 0) - (b.start ?? 0) || a.id - b.id),
    exams: examDaysAhead(today).filter(({ day }) => isShown(day)),
    jobsClosing,
    volunteersOn: Object.fromEntries(WEEKDAYS.map((day) => [day, programs.filter(({ weekdays }) => weekdays.includes(day)).length])) as Record<Weekday, number>,
  };
}

/** The first `limit` with no more than one from each: a host puts up the same event for every city. */
export function onePerSource<Item>(items: readonly Item[], sourceOf: (item: Item) => string | number, limit: number): Item[] {
  const picked = new Map<string | number, Item>();
  for (const item of items) {
    if (picked.size === limit) break;
    if (!picked.has(sourceOf(item))) picked.set(sourceOf(item), item);
  }
  return [...picked.values()];
}

/** The nearest deadline first, and those without one after them by when they start. */
function bySoonest(events: readonly Event[]): Event[] {
  const time = (date: Date | null) => date?.getTime() ?? Infinity;
  return [...events].sort((a, b) => time(a.recruitmentEndAt) - time(b.recruitmentEndAt) || time(a.startAt) - time(b.startAt) || b.id - a.id);
}

const ACTIVITY_TYPES = ["SUPPORTERS", "CONTEST", "VOLUNTEER"];
const LEARNING_TYPES = ["CONTINUING_EDUCATION", "CONFERENCE", "SEMINAR", "WORKSHOP", "WEBINAR", "TRAINING", "EDUCATION"];

/** What students can still apply for: supporters, contests, group volunteering, and whatever names them. */
export function eventsForStudents(events: readonly Event[], now: Date): Event[] {
  return bySoonest(events.filter((event) => getEventStanding(event, now).isOpen && (ACTIVITY_TYPES.includes(event.eventTypeCode) || /학생|예비\s*간호사/.test(event.title))));
}

/** Days it takes to change a shift or a day off. */
const NOTICE_DAYS = 3;

/** What nurses can still sign up to learn from, with time to arrange the day off. */
export function eventsForNurses(events: readonly Event[], now: Date): Event[] {
  return events
    .filter((event) => {
      const start = momentOf(event.startAt);
      return LEARNING_TYPES.includes(event.eventTypeCode) && !/학생/.test(event.title)
        && start != null && daysUntil(start.day, now) >= NOTICE_DAYS && getEventStanding(event, now).isOpen !== false;
    })
    .sort((a, b) => a.startAt!.getTime() - b.startAt!.getTime() || a.id - b.id);
}

const employerOf = ({ job }: MarketJob) => job.company.id;

/** The ones to apply to first. */
export function closingFirst(jobs: readonly MarketJob[], limit: number): MarketJob[] {
  return onePerSource(byDeadline(jobs), employerOf, limit);
}

/** Whether a posting tells its shifts, and has no work at night among them. */
export function isWithoutNights({ brief }: MarketJob): boolean {
  const kind = getShiftKind(brief);
  return kind === "daytime" || kind === "dayEvening";
}

/** The latest that tell what they pay and when one works, as those can be compared. */
export function latestTold(jobs: readonly MarketJob[], limit: number): MarketJob[] {
  return onePerSource(byNewest(jobs.filter(({ brief }) => brief.pay != null && brief.hours != null)), employerOf, limit);
}

/** Volunteering near nursing that says what one does there and when, from as many places as there is room for. */
export function programsForStudents(programs: readonly VolunteerProgram[], limit: number): VolunteerProgram[] {
  const suited = programs.filter((program) => suitsNurses(program) && program.summary != null && program.weekdays.length > 0 && program.eventId == null
    && !program.tags.includes("LICENSE_REQUIRED"));
  const ordered = [...suited.filter(({ category }) => category === "NURSING"), ...byRecruitmentEnd(suited.filter(({ category, weekdays }) => category !== "NURSING" && weekdays.includes("SATURDAY")))];
  return onePerSource(ordered, ({ organization }) => organization.id, limit);
}

const count = (value: number) => value.toLocaleString("ko-KR");

/** `1월 22일 (금)` in a sentence: `2027년 1월 22일 금요일`. */
export function fullDay(day: string): string {
  const [year, month, date] = day.split("-").map(Number);
  return `${year}년 ${month}월 ${date}일 ${weekdayLetter(day)}요일`;
}

/** What is open today, in a sentence that holds on its own. Null for what could not be read. */
export function describeHome({ jobs, events, programs }: { jobs: number | null; events: number | null; programs: number | null }, now: Date): string {
  const facts = [
    jobs && `채용 공고 ${count(jobs)}건`, events && `대외활동·행사 ${count(events)}개`, programs && `봉사활동 ${count(programs)}개`,
  ].filter(Boolean) as string[];
  if (facts.length === 0) return "간호 채용 공고와 대외활동, 봉사활동을 한곳에서 찾아보세요.";
  const [, month, day] = getKoreanDate(now)!.split("-").map(Number);
  const last = facts.at(-1)!;
  return `${month}월 ${day}일 기준으로 지금 지원하거나 신청할 수 있는 ${facts.join(", ")}${objectParticle(last)} 모았어요.`;
}

export type PayBin = { from: number; count: number; isMiddle: boolean };
const BIN = 200_000;

/** How many postings start at which pay, in steps of 20만원. The few beyond the ends join the last steps. */
export function binPay({ values, low, high }: Spread): PayBin[] {
  const stepOf = (won: number) => Math.floor(won / BIN) * BIN;
  const first = stepOf(values[Math.floor(values.length * 0.03)]);
  const last = stepOf(values[Math.ceil(values.length * 0.97) - 1]);
  const bins = Array.from({ length: (last - first) / BIN + 1 }, (_, index): PayBin => {
    const from = first + index * BIN;
    return { from, count: 0, isMiddle: from >= stepOf(low) && from <= stepOf(high) };
  });
  for (const value of values) bins[(Math.min(last, Math.max(first, stepOf(value))) - first) / BIN].count++;
  return bins;
}
