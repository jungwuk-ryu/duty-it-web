import { eventWhen, getEventStanding } from "./event-schedule";
import { compactEventTypeName, eventTypeHref } from "./event-types";
import { koreanDate } from "./seo-date";
import type { Event } from "./schemas/event";
import { SITE_ORIGIN, type Breadcrumb } from "./seo";

/** The longest title that still has room for the day, the host and the type, and for the day alone. */
const SHORT_TITLE = 40;
const LONG_TITLE = 60;
const DESCRIPTION_LENGTH = 155;

export function getEventCanonicalUrl(eventId: number): string {
  return `${SITE_ORIGIN}/events/${eventId}`;
}

/**
 * The title, with the host and the kind of event where it leaves them out: people search
 * for both. The day tells one from the same event held again.
 */
export function getEventPageTitle({ title, hosts, eventTypeCode, eventTypeName, startAt }: Pick<Event, "title" | "hosts" | "eventTypeCode" | "eventTypeName" | "startAt">): string {
  const squash = (text: string) => text.replace(/[^\p{L}\p{N}]/gu, "");
  const says = (words: string) => squash(title).includes(squash(words));
  const type = compactEventTypeName(eventTypeName);
  const day = startAt ? koreanDate(startAt) : "";
  const missing = title.length > LONG_TITLE ? [] : [
    day && !says(day.replace(/^\d+년 /, "")) && day,
    title.length <= SHORT_TITLE && !says(hosts[0].name) && hosts[0].name,
    title.length <= SHORT_TITLE && eventTypeCode !== "ETC" && !type.split(/[·/]/).some(says) && type,
  ].filter(Boolean);
  return [title, missing.join(" "), "듀잇"].filter(Boolean).join(" | ");
}

/** When, until when and by whom, then what it is about in the summary's first words. */
export function getEventMetadataDescription(event: Event, about: string | null = null, now = new Date()): string {
  const { label, detail, isOpen, isCounting } = getEventStanding(event, now);
  const when = eventWhen(event, now);
  const facts = [
    isCounting ? `신청 ${detail}` : isOpen === false ? label : null,
    when && `일정 ${when}`,
    `주최 ${event.hosts.map(({ name }) => name).join("·")}`,
  ].filter(Boolean).join(", ");
  const rest = about ?? [`${event.title.replace(/[.!\s]+$/, "")}.`, isOpen !== false && "신청 방법과 자세한 내용은 주최 페이지에서 확인하세요."].filter(Boolean).join(" ");
  const description = [`${facts}.`, rest].filter(Boolean).join(" ").replace(/\s+/g, " ");
  return description.length <= DESCRIPTION_LENGTH ? description : `${description.slice(0, DESCRIPTION_LENGTH - 1).replace(/\s+\S*$/, "")}…`;
}

/** The type level is the page that collects the type's events. */
export function getEventBreadcrumbs(event: Pick<Event, "id" | "title" | "eventTypeCode" | "eventTypeName">): Breadcrumb[] {
  return [
    { name: "듀잇", path: "/" }, { name: "대외활동·행사", path: "/events" },
    { name: event.eventTypeName, path: eventTypeHref(event.eventTypeCode) },
    { name: event.title, path: `/events/${event.id}` },
  ];
}
