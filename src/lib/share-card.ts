import "server-only";

import { createHash } from "node:crypto";
import type { JobBrief } from "./job-brief/brief";
import type { JobShift } from "./job-brief/shift";
import { getJobCard } from "./job-card";
import { nearDayText } from "./korean-day";
import { eventWhenShort, getEventDate, momentOf } from "./event-schedule";
import { compactEventTypeName } from "./event-types";
import type { Event } from "./schemas/event";
import type { JobPosting } from "./schemas/job";
import type { VolunteerProgram } from "./schemas/volunteer";
import { SITE_ORIGIN, type PageImage } from "./seo";
import { uploadUrl } from "./upload";
import { areaText, recordingPortals, recruitment, scheduleText } from "./volunteers";

/**
 * What the picture says that goes with a shared link. Chat apps keep it as long as they
 * like, so it names days ("12월 31일까지") and never says how far off they are.
 */
export type ShareCard = {
  /** `간호사 채용 · 부산 북구` */
  kind: string;
  by: string | null;
  title: string;
  /** In place of facts, for a page that gathers many. */
  text: string | null;
  facts: { label: string; value: string }[];
  /** A job's shifts, drawn along the day. */
  shifts: JobShift[];
  /** What stands beside an event: its poster, or else its day. */
  side: { poster: string | null; type: string; date: { month: string; day: string; note: string | null } | null } | null;
};

export const SHARE_SIZE = { width: 1200, height: 630 };
/** Changes with the drawing, for chat apps to fetch the pictures anew. */
const DESIGN = 1;

/** ㈜, ㎎, Ⅱ and letters as wide as Korean ones, which plain letters say as well. */
const COMPOSED = /[\u2160-\u217F\u3000\u3200-\u33FF\uFF01-\uFF5E]/g;
/** Ornaments and Chinese letters: the font has no shapes for them, and next/og would go and look for some. */
const NOT_DRAWN = /[^\u0020-\u007E\u00A1-\u024F\u2010-\u2027\u2030-\u2044\u2103\u2190-\u2193\u2460-\u2473\u3001\u3002\u3008-\u3011\u3131-\u318E\uAC00-\uD7A3]/gu;
const drawn = (text: string) => text.normalize("NFC").replace(COMPOSED, (character) => character.normalize("NFKC"))
  .replace(NOT_DRAWN, " ").replace(/\(\s*\)|\[\s*\]/g, " ").replace(/\s+/g, " ").replace(/([([]) | ([)\]])/g, "$1$2").trim();

function shareCard({ kind, by, title, text, facts, shifts, side }: Partial<Omit<ShareCard, "facts">> & Pick<ShareCard, "kind" | "title"> & { facts?: [label: string, value: string | null | undefined][] }): ShareCard {
  return {
    kind: drawn(kind), by: by ? drawn(by) : null, title: drawn(title), text: text ? drawn(text) : null,
    facts: (facts ?? []).flatMap(([label, value]) => value ? [{ label, value: drawn(value) }] : []),
    shifts: shifts ?? [], side: side ?? null,
  };
}

/** The picture of the page at `path`, and what it shows in words. */
export function getShareImage(path: string, card: ShareCard): PageImage {
  return {
    url: `${SITE_ORIGIN}${getShareImagePath(path, card)}`, ...SHARE_SIZE,
    alt: [[card.by, card.title].filter(Boolean).join(" "), card.text, card.facts.map(({ label, value }) => `${label} ${value}`).join(", ")].filter(Boolean).join(". "),
  };
}

/** `/og/jobs/9005.jpg?v=…` for `/jobs/9005`. It changes with what the picture shows. */
export function getShareImagePath(path: string, card: ShareCard): string {
  const version = createHash("sha256").update(JSON.stringify([DESIGN, card])).digest("base64url").slice(0, 10);
  return `/og${path === "/" ? "/home" : path}.jpg?v=${version}`;
}

export function getJobShareCard(job: JobPosting, brief: JobBrief, now = new Date()): ShareCard {
  const { title, employer, place, pay, hours, shifts, career } = getJobCard(job, brief, now);
  const { closing: { isClosed, kind, date } } = brief;
  return shareCard({
    kind: ["간호사 채용", place].filter(Boolean).join(" · "), by: employer, title, shifts,
    facts: [
      ["급여", pay], ["근무", hours], ["경력", career?.replace(/^경력 (?=\d)/, "").replace(/^경력$/, "필요")],
      ["접수", isClosed ? "마감" : date ? `${nearDayText(date, now)}까지` : { fixed: null, onHire: "채용 시 마감", ongoing: "상시 채용", unknown: null }[kind]],
    ],
  });
}

export function getEventShareCard(event: Event, now = new Date()): ShareCard {
  const deadline = momentOf(event.recruitmentEndAt);
  return shareCard({
    kind: compactEventTypeName(event.eventTypeName), by: event.hosts.map(({ name }) => name).join(" · "), title: event.title,
    facts: [["일정", eventWhenShort(event, now)], ["신청", deadline && `${nearDayText(deadline.day, now)}까지`]],
    side: { poster: uploadUrl(event.thumbnail), type: event.eventType, date: getEventDate(event, now) },
  });
}

export function getVolunteerShareCard(program: VolunteerProgram, now = new Date()): ShareCard {
  const { title, organization, weekdays, timeSlots, recruitEndDate, openSessionCount } = program;
  const { status } = recruitment(program, now);
  return shareCard({
    kind: ["봉사활동", areaText(program)].filter(Boolean).join(" · "), by: organization.name, title,
    facts: [
      ["활동", scheduleText(weekdays, timeSlots)],
      // Of several sessions the program names only the day the first closes.
      ["모집", status === "CLOSED" ? "마감" : openSessionCount > 1 ? `회차 ${openSessionCount}개` : recruitEndDate && `${nearDayText(recruitEndDate, now)}까지`],
      ["신청", recordingPortals(program).map(({ short }) => short).join("·") || null],
    ],
  });
}

/** For a page that gathers many. */
export function getListShareCard(kind: string, title: string, text: string): ShareCard {
  return shareCard({ kind, title, text });
}
