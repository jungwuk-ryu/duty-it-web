import { clockTime, DAY_MINUTES, durationText, type JobShift } from "./job-brief/shift";
import { addDays, daysBetween, daysUntil, dayText, dayWithWeekday, isWeekend, mondayOf, nearDayText, periodText, weekdayLetter } from "./korean-day";
import type { Event } from "./schemas/event";
import { getKoreanDate } from "./seo-date";

// When an event takes place, whether one can still apply, and how it fits around work.
// Cards use this too, so it stays free of anything only a server can run.

type EventDates = Pick<Event, "startAt" | "endAt" | "recruitmentStartAt" | "recruitmentEndAt" | "eventStatus">;

/** A day in Korea, and the minute of that day where a time was given. */
export type Moment = { day: string; minute: number | null };

/** The API has no days without a time: midnight, and 23:59 at the end, stand for none. */
export function momentOf(date: Date | null): Moment | null {
  if (!date) return null;
  const minute = Math.trunc((date.getTime() / 60_000 + 9 * 60) % DAY_MINUTES);
  return { day: getKoreanDate(date)!, minute: minute === 0 || minute === DAY_MINUTES - 1 ? null : minute };
}

/** `1월 5일 (화) 18:00` */
function momentText({ day, minute }: Moment, now: Date, say = dayText): string {
  return minute == null ? dayWithWeekday(day, now, say) : `${dayWithWeekday(day, now, say)} ${clockTime(minute)}`;
}

/** The longest an event may run and still be told day by day. */
const SHORT = 14;

type EventSpan = { start: Moment; end: Moment | null; days: number };

function spanOf({ startAt, endAt }: Pick<Event, "startAt" | "endAt">): EventSpan | null {
  const start = momentOf(startAt);
  if (!start) return null;
  const end = endAt && startAt && endAt > startAt ? momentOf(endAt) : null;
  return { start, end, days: end ? daysBetween(start.day, end.day) + 1 : 1 };
}

/** `1월 16일 (토) 14:00 ~ 17:00`, `1월 18일 (월) ~ 19일 (화)`, `3월 2일 ~ 11월 30일`. Null without a date. */
export function eventWhen(event: Pick<Event, "startAt" | "endAt">, now = new Date()): string | null {
  const span = spanOf(event);
  if (!span) {
    const end = momentOf(event.endAt);
    return end && `${momentText(end, now)}까지`;
  }
  const { start, end, days } = span;
  if (days === 1) return `${momentText(start, now)}${start.minute != null && end?.minute != null ? ` ~ ${clockTime(end.minute)}` : ""}`;
  return days > SHORT ? periodText(start.day, end!.day, now) : fewDays(start.day, end!.day, now);
}

/** `1월 18일 (월) ~ 19일 (화)`. What both days share is said once. */
function fewDays(start: string, end: string, now: Date, say = dayText): string {
  const shared = start.slice(0, 7) === end.slice(0, 7) ? /^.*월 / : start.slice(0, 4) === end.slice(0, 4) ? /^\d+년 / : /^$/;
  return `${dayWithWeekday(start, now, say)} ~ ${dayWithWeekday(end, now, say).replace(shared, "")}`;
}

/** The same in the room a card has: `1월 16일 (토) 14:00`, `3월 5일부터 약 1년`. */
export function eventWhenShort(event: Pick<Event, "startAt" | "endAt">, now = new Date()): string | null {
  const span = spanOf(event);
  if (!span) return eventWhen(event, now);
  const { start, end, days } = span;
  if (days === 1) return momentText(start, now, nearDayText);
  return days > SHORT ? `${nearDayText(start.day, now)}부터 ${roughLength(days)}` : fewDays(start.day, end!.day, now, nearDayText);
}

/** How long it takes, and how much of that falls on a weekend: `3시간`, `3일 동안 · 평일 1일, 주말 2일`, `약 10개월 동안`. */
export function eventLength(event: Pick<Event, "startAt" | "endAt">): string | null {
  const span = spanOf(event);
  if (!span) return null;
  const { start, end, days } = span;
  if (days === 1) return start.minute != null && end?.minute != null ? durationText(end.minute - start.minute) : null;
  if (days <= SHORT) {
    const weekend = eventDays(event).filter(isWeekend).length;
    return `${days}일 동안 · ${[days > weekend && `평일 ${days - weekend}일`, weekend > 0 && `주말 ${weekend}일`].filter(Boolean).join(", ")}`;
  }
  return `${roughLength(days)} 동안`;
}

function roughLength(days: number): string {
  if (days < 60) return `약 ${Math.round(days / 7)}주`;
  const months = Math.round(days / 30.4);
  return months % 12 === 0 ? `약 ${months / 12}년` : `약 ${months}개월`;
}

/** When a longer event begins on its first day and ends on its last. */
export function eventHours(event: Pick<Event, "startAt" | "endAt">): string | null {
  const span = spanOf(event);
  if (!span || span.days === 1 || span.days > SHORT) return null;
  const { start, end } = span;
  return [start.minute != null && `첫날 ${clockTime(start.minute)} 시작`, end?.minute != null && `마지막 날 ${clockTime(end.minute)} 끝`].filter(Boolean).join(", ") || null;
}

/** Every day of an event short enough to be told that way. */
export function eventDays(event: Pick<Event, "startAt" | "endAt">): string[] {
  const span = spanOf(event);
  return span && span.days <= SHORT ? Array.from({ length: span.days }, (_, index) => addDays(span.start.day, index)) : [];
}

/** `오늘`, `내일`, `23일 뒤`. Null once it is under way. */
export function untilStart({ startAt }: Pick<Event, "startAt">, now = new Date()): string | null {
  const start = momentOf(startAt);
  const days = start && daysUntil(start.day, now);
  if (days == null || days < 0) return null;
  return days === 0 ? "오늘" : days === 1 ? "내일" : `${days}일 뒤`;
}

export type EventStanding = {
  /** `D-7`, `오늘 마감`, `모집 중`, `1월 5일 신청 시작`, `신청 마감`, `신청 기간 확인 필요` */
  label: string;
  detail: string | null;
  /** Whether one can apply. Null when the host has not told DuIt. */
  isOpen: boolean | null;
  /** While a deadline draws near. */
  isCounting: boolean;
};

/**
 * Whether one can still apply. DuIt's own status calls every event ahead `시작 대기`,
 * those that no longer take anyone as well as those whose deadline nobody knows.
 */
export function getEventStanding({ eventStatus, recruitmentStartAt, recruitmentEndAt }: EventDates, now = new Date()): EventStanding {
  const deadline = momentOf(recruitmentEndAt);
  const until = deadline && `${momentText(deadline, now)}까지`;
  if (eventStatus === "FINISHED") return { label: "끝난 행사", detail: null, isOpen: false, isCounting: false };
  if (eventStatus === "RECRUITMENT_WAITING") {
    const opening = momentOf(recruitmentStartAt);
    return { label: opening ? `${dayText(opening.day, now)} 신청 시작` : "신청 예정", detail: until, isOpen: false, isCounting: false };
  }
  if (deadline) {
    const days = daysUntil(deadline.day, now);
    const isOver = deadline.minute == null ? days < 0 : recruitmentEndAt! <= now;
    return isOver
      ? { label: "신청 마감", detail: `${dayWithWeekday(deadline.day, now)}에 마감했어요`, isOpen: false, isCounting: false }
      : { label: days === 0 ? "오늘 마감" : `D-${days}`, detail: until, isOpen: true, isCounting: true };
  }
  const isRecruiting = eventStatus === "RECRUITING";
  return {
    label: isRecruiting ? "모집 중" : eventStatus === "ACTIVE" ? "진행 중" : "신청 기간 확인 필요",
    detail: isRecruiting ? "마감일은 주최 페이지에서 확인해 주세요" : "신청할 수 있는지 주최 페이지에서 확인해 주세요",
    isOpen: isRecruiting ? true : null,
    isCounting: false,
  };
}

export type EventBadge = { text: string; tone: "counting" | "open" | "closed" };

/** An event's standing in the few words of a card. A number always says what it counts to. */
export function getEventBadge(event: EventDates, now = new Date()): EventBadge {
  const { label, isOpen, isCounting } = getEventStanding(event, now);
  if (isCounting) return { text: label.startsWith("D-") ? `마감 ${label}` : label, tone: "counting" };
  const start = isOpen === null && momentOf(event.startAt);
  const days = start ? daysUntil(start.day, now) : -1;
  if (days >= 0) return { text: days === 0 ? "오늘 시작" : `시작 D-${days}`, tone: "open" };
  return { text: label, tone: isOpen === false ? "closed" : "open" };
}

/** The date an event goes by, for a card to set large: its first day, or else the last day to apply. */
export function getEventDate(event: EventDates, now = new Date()): { month: string; day: string; note: string | null } | null {
  const span = spanOf(event);
  const day = span?.start.day ?? momentOf(event.recruitmentEndAt)?.day;
  if (!day) return null;
  const [month, date] = nearDayText(day, now).split(/ (?=\d+일$)/);
  const note = !span ? "신청 마감"
    : span.days > 1 ? eventLength(event)!.split(" · ")[0]
      : `${weekdayLetter(day)}요일${span.start.minute == null ? "" : ` ${clockTime(span.start.minute)}`}`;
  return { month, day: date.replace("일", ""), note };
}

export type PlanDay = { day: string; isToday: boolean; isDeadline: boolean; isEvent: boolean; label: string | null };
export type PlanWeek = { days: PlanDay[]; /** Whether weeks were left out before it. */ isLater: boolean };

/**
 * The weeks that matter for joining in: this one, the one the deadline is in, and those
 * of the event. Of a long event only the first day counts. Empty once all of it is past.
 */
export function getPlanWeeks(event: EventDates, now = new Date()): PlanWeek[] {
  const today = getKoreanDate(now)!;
  const span = spanOf(event);
  const { isCounting } = getEventStanding(event, now);
  const deadline = isCounting ? momentOf(event.recruitmentEndAt)!.day : null;
  const isLong = span != null && span.days > SHORT;
  const eventDates = isLong ? [span.start.day] : eventDays(event);
  const isAhead = eventDates.length > 0 && eventDates.at(-1)! >= today;
  const marked = [today, ...(deadline ? [deadline] : []), ...(isAhead ? eventDates : [])];
  if (marked.length === 1 || event.eventStatus === "FINISHED") return [];

  const mondays = [...new Set(marked.map(mondayOf))].sort();
  return mondays.map((monday, week) => ({
    isLater: week > 0 && daysBetween(mondays[week - 1], monday) > 7,
    days: Array.from({ length: 7 }, (_, index) => {
      const day = addDays(monday, index);
      const isEvent = isAhead && eventDates.includes(day);
      const label = day === deadline ? "마감" : isEvent && day === eventDates[0] ? (isLong ? "시작" : "행사") : day === today ? "오늘" : null;
      return { day, isToday: day === today, isDeadline: day === deadline, isEvent, label };
    }),
  }));
}

/** The hours DuIt's job postings give most often for each kind of work (counted 2026-12-24 in 916 postings). */
export const USUAL_SHIFTS: readonly (JobShift & { isLastNight?: boolean })[] = [
  { name: "나이트", start: -2 * 60, end: 8 * 60, isLastNight: true },
  { name: "데이", start: 7 * 60, end: 15 * 60 },
  { name: "상근", start: 9 * 60, end: 18 * 60 },
  { name: "이브닝", start: 14 * 60, end: 22 * 60 },
  { name: "나이트", start: 22 * 60, end: 32 * 60 },
];

export type ShiftFit = {
  shift: (typeof USUAL_SHIFTS)[number];
  /** `전날 나이트` */
  name: string;
  /** Null when the event gives no end to tell by. */
  overlaps: boolean | null;
  text: string;
};

/** Which comes first, and how many minutes lie between them. Null when they overlap, undefined when one cannot tell. */
export function gapBetween(event: { start: number; end: number | null }, shift: Pick<JobShift, "start" | "end">): { first: "shift" | "event"; minutes: number } | null | undefined {
  if (event.start >= shift.end) return { first: "shift", minutes: event.start - shift.end };
  if (event.start >= shift.start) return null;
  if (event.end == null) return undefined;
  return event.end > shift.start ? null : { first: "event", minutes: shift.start - event.end };
}

/** How an event of one day fits around work that day. Null when its hours are not known, or there are several days. */
export function fitAroundShifts(event: Pick<Event, "startAt" | "endAt">): { start: number; end: number | null; fits: ShiftFit[] } | null {
  const span = spanOf(event);
  if (!span || span.days > 1 || span.start.minute == null) return null;
  const start = span.start.minute;
  const end = span.end?.minute ?? null;
  const isDayOff = isWeekend(span.start.day);
  const fits = USUAL_SHIFTS.map((shift): ShiftFit => {
    const name = shift.isLastNight ? "전날 나이트" : shift.name;
    if (shift.name === "상근" && isDayOff) return { shift, name, overlaps: false, text: "주말이라 쉬는 날" };
    const gap = gapBetween({ start, end }, shift);
    if (gap === undefined) return { shift, name, overlaps: null, text: "끝나는 시각 확인" };
    if (gap === null) return { shift, name, overlaps: true, text: "근무와 겹침" };
    const wait = gap.minutes > 0 && durationText(gap.minutes);
    return {
      shift, name, overlaps: false,
      text: gap.first === "shift" ? (wait ? `퇴근 ${wait} 뒤 시작` : "퇴근하면 바로 시작") : wait ? `끝나고 ${wait} 뒤 출근` : "끝나면 바로 출근",
    };
  });
  return { start, end, fits };
}

/** What to do about work that day: the roster of a month is made in the month before. */
export function rosterAdvice(event: Pick<Event, "startAt" | "endAt">, now = new Date()): string | null {
  const span = spanOf(event);
  const today = getKoreanDate(now)!;
  if (!span || span.days > SHORT || span.start.day <= today) return null;
  const { day } = span.start;
  const days = span.days === 1 ? "이날" : "행사 날";
  return day.slice(0, 7) === today.slice(0, 7)
    ? `이번 달 근무표에서 ${days} 근무를 확인해 보세요.`
    : `교대근무라면 ${Number(day.slice(5, 7))}월 근무표가 나오기 전에 ${days} 오프를 신청해 두세요.`;
}

/** `평일 1일, 주말 2일을 비워야 해요`, for an event of a few days. */
export function daysOffHeadline(event: Pick<Event, "startAt" | "endAt">): string | null {
  const days = eventDays(event);
  return days.length > 1 ? `모두 참여하려면 ${eventLength(event)!.split(" · ")[1]}을 비워야 해요` : null;
}

/** `데이·이브닝 근무와 겹쳐요` */
export function fitHeadline(fits: readonly ShiftFit[]): string {
  const clashing = fits.filter(({ overlaps }) => overlaps).map(({ name }) => name);
  if (clashing.length > 0) return `${clashing.join("·")} 근무와 겹쳐요`;
  return fits.some(({ overlaps }) => overlaps == null) ? "끝나는 시각을 확인해 보세요" : "어느 근무와도 겹치지 않아요";
}
