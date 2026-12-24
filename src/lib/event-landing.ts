import { eventWhenShort, getEventStanding, momentOf } from "./event-schedule";
import { subjectParticle, topicParticle } from "./job-brief/particle";
import { daysUntil, nearDayText } from "./korean-day";
import { LEAST_LISTED, readPage, readParam, type LandingSearchParams } from "./landing";
import type { Event } from "./schemas/event";
import { getKoreanDate, koreanDate } from "./seo-date";

// What the pages that gather events have in common: which are still open, in what order, and what
// can be said of them all.

export const EVENT_SORTS = { deadline: "마감 임박순", start: "시작 임박순", newest: "최신 등록순" } as const;
export type EventSort = keyof typeof EVENT_SORTS;

/** What is asked of a page that gathers the open events of one type. */
export type EventLandingQuery = {
  page: number;
  sort: EventSort;
  /** The month they start in, `2027-01`. */
  month: string | null;
};

export function readEventLandingQuery(params: LandingSearchParams): EventLandingQuery {
  const sort = readParam(params, "sort");
  const month = readParam(params, "month");
  return {
    page: readPage(params),
    sort: Object.hasOwn(EVENT_SORTS, sort) ? sort as EventSort : "deadline",
    month: /^\d{4}-(0[1-9]|1[0-2])$/.test(month) ? month : null,
  };
}

export function eventLandingHref(path: string, { page = 1, sort = "deadline", month = null }: Partial<EventLandingQuery>): string {
  const params = new URLSearchParams();
  if (month) params.set("month", month);
  if (sort !== "deadline") params.set("sort", sort);
  if (page > 1) params.set("page", String(page));
  return params.size > 0 ? `${path}?${params}` : path;
}

const startOf = (event: Event) => momentOf(event.startAt)?.day ?? null;

/** The month an event to come starts in. Null once it has started, and without a date. */
export function startMonth(event: Event, now: Date): string | null {
  const day = startOf(event);
  return day != null && day >= getKoreanDate(now)! ? day.slice(0, 7) : null;
}

/** Those one may still apply for: where nobody knows until when, they count. */
export function openEvents(events: readonly Event[], now: Date): Event[] {
  return events.filter((event) => getEventStanding(event, now).isOpen !== false);
}

/** The last day to apply, of an event that takes applications. */
function openUntil(event: Event, now: Date): string | null {
  const { isOpen } = getEventStanding(event, now);
  return isOpen ? momentOf(event.recruitmentEndAt)?.day ?? null : null;
}

export function sortEvents(events: readonly Event[], sort: EventSort, now: Date): Event[] {
  if (sort === "newest") return [...events].sort((a, b) => b.id - a.id);
  const today = getKoreanDate(now)!;
  // To come first, then those under way, then those without a day.
  const byStart = (event: Event) => {
    const day = startOf(event);
    return day == null ? "3" : day >= today ? `1${day}${String(momentOf(event.startAt)!.minute ?? 0).padStart(4, "0")}` : `2${day}`;
  };
  const keys = new Map(events.map((event) => [event.id, [sort === "deadline" ? openUntil(event, now) ?? "9" : "", byStart(event)].join("|")]));
  return [...events].sort((a, b) => keys.get(a.id)!.localeCompare(keys.get(b.id)!) || b.id - a.id);
}

export type EventsSummary = {
  total: number;
  /** How many tell until when one can apply, and how many of those only within a week. */
  dated: number;
  soon: number;
  /** The one to apply for first, and the last day for it. */
  next: { title: string; day: string } | null;
  /** The next to begin. */
  ahead: { title: string; day: string } | null;
};

export function summarizeEvents(open: readonly Event[], now: Date): EventsSummary {
  const deadlines = open.flatMap((event) => {
    const day = openUntil(event, now);
    return day == null ? [] : [{ title: event.title, day }];
  }).sort((a, b) => a.day.localeCompare(b.day));
  const [ahead] = sortEvents(open.filter((event) => startMonth(event, now) != null), "start", now);
  return {
    total: open.length, dated: deadlines.length, soon: deadlines.filter(({ day }) => daysUntil(day, now) <= 7).length,
    next: deadlines[0] ?? null, ahead: ahead ? { title: ahead.title, day: startOf(ahead)! } : null,
  };
}

const many = (count: number) => `${count.toLocaleString("ko-KR")}개`;

/** What the open events of `subject` have in common, in sentences that hold on their own when quoted. */
export function describeEvents(subject: string, { total, dated, soon, next, ahead }: EventsSummary, readAt: Date): string[] {
  if (total === 0) return [`${koreanDate(readAt)} 기준으로 신청할 수 있는 ${subject}${subjectParticle(subject)} 없어요.`];
  return [
    `${koreanDate(readAt)} 기준으로 신청을 마감하지 않은 ${subject}${topicParticle(subject)} ${many(total)}예요.`,
    next && `신청 마감이 가장 가까운 활동은 ‘${next.title}’(${nearDayText(next.day, readAt)} 마감)이에요.`,
    soon > 0 && dated >= LEAST_LISTED && soon < total && `마감일을 밝힌 ${many(dated)} 가운데 ${many(soon)}가 일주일 안에 신청을 마감해요.`,
    !next && ahead && `가장 먼저 열리는 행사는 ‘${ahead.title}’(${nearDayText(ahead.day, readAt)} 시작)이에요.`,
  ].filter((sentence): sentence is string => typeof sentence === "string");
}

/** The same in the length of a search result. */
export function getEventsDescription(subject: string, { total, next, ahead }: EventsSummary, readAt: Date): string {
  const [, month, day] = getKoreanDate(readAt)!.split("-").map(Number);
  return [
    total > 0 ? `${month}월 ${day}일 기준 신청할 수 있는 ${subject} ${many(total)}.` : `${subject} 일정과 모집 소식을 모았어요.`,
    next ? `가장 가까운 마감은 ${nearDayText(next.day, readAt)}.` : ahead && `가장 가까운 일정은 ${nearDayText(ahead.day, readAt)}.`,
    "일정과 주최기관, 신청 기간을 비교하고 주최 페이지에서 바로 신청하세요.",
  ].filter(Boolean).join(" ");
}

export type AgendaRow = { event: Event; when: string };
export type AgendaGroup = { key: string; label: string; rows: AgendaRow[] };

/** How many months have a list each. */
const MONTHS_APART = 4;

/** Every open event by the month it starts in, then those without a day, then those under way. */
export function getEventAgenda(events: readonly Event[], now: Date): AgendaGroup[] {
  const today = getKoreanDate(now)!;
  const groups = new Map<string, AgendaGroup>();
  const add = (key: string, label: string, row: AgendaRow) => {
    const group = groups.get(key) ?? { key, label, rows: [] };
    group.rows.push(row);
    groups.set(key, group);
  };
  for (const event of sortEvents(events, "start", now)) {
    const month = startMonth(event, now);
    const when = eventWhenShort(event, now) ?? "";
    if (month) {
      const [year, number] = month.split("-").map(Number);
      // The heading says the month.
      add(month, `${year === Number(today.slice(0, 4)) ? "" : `${year}년 `}${number}월`, { event, when: when.replace(/^(?:\d+년 )?\d+월 /, "") });
    } else if (startOf(event) != null) {
      const end = momentOf(event.endAt)?.day;
      add("ongoing", "이미 시작한 행사", { event, when: end != null && end >= today ? `${nearDayText(end, now)}까지` : when });
    } else {
      const day = openUntil(event, now);
      add("open", "모집 중인 활동", { event, when: day ? `${nearDayText(day, now)} 마감` : when || "상시" });
    }
  }
  const last = ["open", "ongoing"].flatMap((key) => groups.get(key) ?? []);
  const open = groups.get("open");
  // One applies for these by the day they close, not by when they start.
  if (open) open.rows = sortEvents(open.rows.map(({ event }) => event), "deadline", now).map((event) => open.rows.find((row) => row.event === event)!);
  const months = [...groups.values()].filter((group) => !last.includes(group));
  const [near, far] = [months.slice(0, MONTHS_APART), months.slice(MONTHS_APART)];
  // Little is known that far ahead: one or two events a month make one list.
  const later = far.length < 2 ? far : [{
    key: "later", label: `${far[0].label} 이후`, rows: far.flatMap(({ rows }) => rows.map(({ event }) => ({ event, when: eventWhenShort(event, now) ?? "" }))),
  }];
  return [...near, ...later, ...last];
}
