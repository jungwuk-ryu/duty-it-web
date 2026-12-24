import "server-only";

import type { CalendarEntry } from "./calendar";
import { quoteText } from "./job-brief/text";
import { SITE_ORIGIN } from "./seo";
import type { VolunteerDetail, VolunteerSession } from "./schemas/volunteer";
import { isHttpUrl } from "./url";
import {
  ageText, eligibilityText, isOnline, recruitment, scheduleText, timeText, VOLUNTEER_PORTALS, volunteerHref,
  WEEKDAY_LABELS, weekdaysText,
} from "./volunteers";
import { TIME_SLOTS, WEEKDAYS, type TimeSlot, type Weekday } from "./weekdays";

export type AiSection = { heading: string; items: string[] };

/** The headings and lists AI wrote. Marks of any other formatting are dropped. */
export function readAiDetails(markdown: string): AiSection[] {
  const sections: AiSection[] = [];
  for (const line of markdown.split("\n").map((part) => part.trim())) {
    const heading = /^#{1,6}\s+(.+)$/.exec(line)?.[1];
    if (heading) sections.push({ heading, items: [] });
    else if (line) {
      if (sections.length === 0) sections.push({ heading: "하는 일", items: [] });
      sections.at(-1)!.items.push(line.replace(/^(?:[-*•]|\d+\.)\s+/, "").replace(/\*\*(.+?)\*\*/g, "$1"));
    }
  }
  return sections.filter(({ items }) => items.length > 0);
}

const DAY_LETTERS = Object.values(WEEKDAY_LABELS).join("");

/** The days `월,화,수`, `월화수` or `월~금` name, or null when the text says something else. */
function readDays(text: string): Weekday[] | null {
  const [, from, to] = /^([월화수목금토일])(?:요일)?\s*[~-]\s*([월화수목금토일])(?:요일)?$/.exec(text) ?? [];
  if (from) {
    const [first, last] = [DAY_LETTERS.indexOf(from), DAY_LETTERS.indexOf(to)];
    return first < last ? WEEKDAYS.slice(first, last + 1) : null;
  }
  const letters = text.replace(/요일|[\s,·/]/g, "");
  const days = WEEKDAYS.filter((_, index) => letters.includes(DAY_LETTERS[index]));
  return days.length > 0 && days.length === letters.length ? days : null;
}

/** What VMS files as `정기 [ 매주 주1회 ]`, the way people say it: `주 1회`. Null when it tells nothing. */
export function tidyRhythm(text: string): string | null {
  const [, kind, inner] = /^(정기|비정기)\s*\[\s*([\s\S]*?)\s*\]$/.exec(text.trim()) ?? [null, null, text.trim()];
  const [, every, rest] = /^(?:(매주|격주|매월|[가-힣]{1,2}째\s*주)\s+)?([\s\S]*)$/.exec(inner)!;
  const days = readDays(rest);
  const times = /^주\s*(\d+)\s*회$/.exec(rest)?.[1];
  const said = /^[\s.,-]*$/.test(rest) || rest === kind ? ""
    : days ? weekdaysText(days)!
    : times ? every === "격주" ? `${times}회` : `주 ${times}회`
    : rest.replace(/^(평일|주말)\s*(오전|오후|저녁|야간)\s*(?:봉사)?$/, "$1 $2").replace(/(협의|조율|조정)\s*가능/g, "$1 가능").replace(/\s+/g, " ");
  const whole = [
    // "매주 주 1회" and "매주 매일" say it twice.
    every && !(every === "매주" && (times || rest === "매일")) ? every.replace(/째\s*주$/, "째 주") : null, said,
  ].filter(Boolean).join(" ");
  if (!whole) return kind;
  return kind === "비정기" ? `비정기 · ${whole}` : whole;
}

/** When a session runs: `월·수 09:00 ~ 12:00`. */
export function sessionSchedule(session: VolunteerSession): string | null {
  const time = timeText(session.activityStartTime, session.activityEndTime);
  const rhythm = session.scheduleText && tidyRhythm(session.scheduleText);
  return [scheduleText(session.weekdays, []) ?? rhythm, time].filter(Boolean).join(" ") || null;
}

export function openSessions({ sessions }: Pick<VolunteerDetail, "sessions">, now = new Date()): VolunteerSession[] {
  return sessions.filter((session) => recruitment(session, now).status !== "CLOSED");
}

/**
 * Where applications for a program stand, by its open sessions. The program itself is
 * filed under the first day one of them closes, which would read as the end of all.
 */
export function getProgramRecruitment({ summary, sessions }: VolunteerDetail, now = new Date()): ReturnType<typeof recruitment> & {
  /** The days its first and its last session close, the same for most. */
  first: string | null;
  last: string | null;
  openCount: number;
} {
  const open = sessions.filter((session) => recruitment(session, now).status === "OPEN");
  const openCount = open.length;
  if (openCount === 0) return { ...recruitment(summary, now), first: summary.recruitEndDate, last: summary.recruitEndDate, openCount };
  const days = open.flatMap(({ recruitEndDate }) => recruitEndDate ?? []).sort();
  const [first, last] = [days[0] ?? null, days.length === openCount ? days.at(-1)! : null];
  if (first !== last) return { status: "OPEN", label: "모집 중", isCounting: false, first, last, openCount };
  return { ...recruitment({ status: "OPEN", recruitStartDate: null, recruitEndDate: last }, now), first, last, openCount };
}

const SLOT_HOURS: Record<TimeSlot, [from: number, to: number]> = { MORNING: [0, 12], AFTERNOON: [12, 18], EVENING: [18, 24] };

function slotsOf({ activityStartTime: start, activityEndTime: end }: VolunteerSession): TimeSlot[] {
  if (start == null) return [];
  const hour = (time: string) => Number(time.slice(0, 2)) + Number(time.slice(3)) / 60;
  const from = hour(start);
  const to = end != null && hour(end) > from ? hour(end) : from + 0.5;
  return TIME_SLOTS.filter((slot) => from < SLOT_HOURS[slot][1] && to > SLOT_HOURS[slot][0]);
}

export type VolunteerWeek = { slot: TimeSlot; days: Weekday[] }[];

/**
 * Which parts of which days one can volunteer in, to hold against classes, clinical
 * practice and shifts. Null when the postings do not tell both.
 */
export function getWeek(detail: VolunteerDetail, now = new Date()): VolunteerWeek | null {
  const sessions = openSessions(detail, now);
  const cells = new Set<string>();
  for (const session of sessions) for (const slot of slotsOf(session)) for (const day of session.weekdays) cells.add(`${slot} ${day}`);
  if (cells.size === 0) return null;
  return TIME_SLOTS.map((slot) => ({ slot, days: WEEKDAYS.filter((day) => cells.has(`${slot} ${day}`)) }));
}

export type VolunteerApply =
  | { kind: "sessions"; label: string }
  | { kind: "link"; label: string; url: string }
  | { kind: "phone"; label: string; phone: string }
  | { kind: "none"; label: string };

/** Where to go from here, as the app decides it. */
export function getVolunteerApply(detail: VolunteerDetail, now = new Date()): VolunteerApply {
  const isUsable = ({ applyUrl }: VolunteerSession) => isHttpUrl(applyUrl);
  const open = detail.sessions.filter((session) => isUsable(session) && recruitment(session, now).status === "OPEN");
  if (open.length > 1) return { kind: "sessions", label: "신청할 회차 고르기" };
  if (open.length === 1) {
    const portal = VOLUNTEER_PORTALS[open[0].source]?.short;
    return { kind: "link", label: portal ? `${portal}에서 신청하기` : "신청하기", url: open[0].applyUrl };
  }
  const posting = detail.sessions.find(isUsable);
  if (posting) return { kind: "link", label: "모집 공고 보기", url: posting.applyUrl };
  return detail.phone ? { kind: "phone", label: "기관에 전화로 문의하기", phone: detail.phone } : { kind: "none", label: "신청 링크가 없어요" };
}

// "이미용 자격증 소지자에 한함", "간호학과 재학생만 가능"
const LIMIT = /자격증|면허|소지|보유|한함|한정|전공|재학|(?:분|자|생|인|사)(?:들)?만(?![가-힣])/;

// Whom it is for, as against what one does there.
const TELLS_WHO = /성인|학생|청소년|누구나|우대|환영|경력|경험|학과|연령|남녀|여성|남성|\d\s*세/;

/** What AI quoted from the posting on who may join, when it does tell that. */
export function getEligibilityQuote({ ai }: VolunteerDetail): string | null {
  const quote = ai?.eligibilityEvidence;
  return quote && (LIMIT.test(quote) || TELLS_WHO.test(quote)) ? quote : null;
}

/** The posting's words for a limit on who may join. AI strings its quotes together with ";". */
function limitIn(text: string | null | undefined): string | null {
  const part = text?.split(/;\s*/).find((words) => LIMIT.test(words))?.trim();
  return part ? quoteText(part, LIMIT.exec(part)!) : null;
}

/**
 * Who may join. The tag for a licence does not say which one: it may be a hairdresser's
 * or a pharmacist's, and nursing students may do as well. So a limit is told in the
 * posting's own words.
 */
export function getWho({ summary: { eligibleFor, tags }, ai, requirements, minAge, maxAge, gender }: VolunteerDetail): { value: string; isQuote: boolean; notes: string[] } {
  const quote = limitIn(ai?.eligibilityEvidence) ?? limitIn(requirements);
  return {
    value: quote ?? (tags.includes("LICENSE_REQUIRED") ? "자격 조건이 있어요" : tags.includes("STUDENT_ONLY") ? "학생만 할 수 있어요" : eligibilityText(eligibleFor) ?? "누구나"),
    isQuote: quote != null,
    notes: [ageText(minAge, maxAge), gender && /^[여남]/.test(gender) ? `${gender[0]}성만` : null].filter((note): note is string => Boolean(note)),
  };
}

/** When one can come, in the fewest words that hold for every open session. */
export function getWhen(detail: VolunteerDetail, now = new Date()): string | null {
  const { weekdays, timeSlots } = detail.summary;
  const schedules = [...new Set(openSessions(detail, now).map(sessionSchedule))];
  if (schedules.length === 1 && schedules[0]) return schedules[0];
  return scheduleText(weekdays, timeSlots) ?? (schedules.length > 1 ? `${schedules.length}가지 일정 가운데 골라요` : null);
}

/** What a volunteer needs to know before the first day and the posting leaves out. */
export function getVolunteerQuestions({ summary, sessions, preTraining, ai, content, requirements }: VolunteerDetail): string[] {
  const text = [content, requirements, preTraining, ai?.details].filter(Boolean).join("\n");
  const says = (words: RegExp) => words.test(text);
  const isInPerson = !isOnline(summary);
  const isNearPatients = ["NURSING", "MEDICAL_SITE", "CARE"].includes(summary.category);
  return [
    !sessions.some(({ activityStartTime }) => activityStartTime) && !says(/\d\s*(?::\s*\d{2}|시(?!간))/) && "몇 시부터 몇 시까지 활동하나요?",
    !says(/정기|꾸준|장기|단기|\d\s*회|하루|당일|개월/) && "한 번만 참여해도 되나요, 정기적으로 와야 하나요?",
    !says(/인정|인증|확인서|실적/) && "봉사 시간은 하루에 몇 시간 인정되나요?",
    !says(/교육|오리엔테이션|OT|오티/i) && "시작하기 전에 받아야 하는 교육이 있나요?",
    isInPerson && isNearPatients && !says(/보건증|건강\s*진단|결핵|예방\s*접종|백신|검사\s*결과/) && "결핵 검진이나 예방접종 확인 서류가 필요한가요?",
    isInPerson && !says(/복장|유니폼|조끼|신발|운동화|가운|준비물|지참/) && "복장이나 챙겨 갈 준비물이 있나요?",
  ].filter((question) => question !== false);
}

/** The last day to apply, for a calendar, while it is still ahead. The first as well, where sessions close on different days. */
export function getVolunteerDeadlineEntries(detail: VolunteerDetail, now = new Date()): (CalendarEntry & { name: string })[] {
  const { summary } = detail;
  const { status, first, last } = getProgramRecruitment(detail, now);
  if (status !== "OPEN") return [];
  const entry = (key: string, name: string, start: string | null) => start == null ? [] : [{
    uid: `volunteer-${summary.id}-${key}`, name,
    title: `[봉사 신청 ${name}] ${summary.title}`,
    details: [summary.organization.name, "신청은 봉사 포털이나 기관의 안내를 따라 주세요."],
    url: `${SITE_ORIGIN}${volunteerHref(summary.id)}`,
    start,
  }];
  return first === last ? entry("deadline", "마감", last) : [...entry("first-deadline", "첫 마감", first), ...entry("deadline", "마지막 마감", last)];
}
