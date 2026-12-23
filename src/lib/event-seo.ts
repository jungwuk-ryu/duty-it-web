import { eventWhen, getEventStanding } from "./event-schedule";
import { compactEventTypeName, eventTypeHref } from "./event-types";
import type { Event } from "./schemas/event";
import { DEFAULT_SOCIAL_IMAGE, SITE_ORIGIN, type Breadcrumb } from "./seo";
import { uploadUrl } from "./upload";

/** The longest title that still has room for the host and the type. */
const SHORT_TITLE = 40;
const DESCRIPTION_LENGTH = 155;

export function getEventCanonicalUrl(eventId: number): string {
  return `${SITE_ORIGIN}/events/${eventId}`;
}

/** The title, with the host and the kind of event where it leaves them out: people search for both. */
export function getEventPageTitle({ title, hosts, eventTypeCode, eventTypeName }: Pick<Event, "title" | "hosts" | "eventTypeCode" | "eventTypeName">): string {
  const squash = (text: string) => text.replace(/[^\p{L}\p{N}]/gu, "");
  const says = (words: string) => squash(title).includes(squash(words));
  const type = compactEventTypeName(eventTypeName);
  const missing = [
    !says(hosts[0].name) && hosts[0].name,
    eventTypeCode !== "ETC" && !type.split(/[·/]/).some(says) && type,
  ].filter(Boolean).join(" ");
  return missing && title.length <= SHORT_TITLE ? `${title} | ${missing} | 듀잇` : `${title} | 듀잇`;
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
  const rest = about ?? (isOpen === false ? null : "신청 방법과 자세한 내용은 주최 페이지에서 확인하세요.");
  const description = [`${facts}.`, rest].filter(Boolean).join(" ").replace(/\s+/g, " ");
  return description.length <= DESCRIPTION_LENGTH ? description : `${description.slice(0, DESCRIPTION_LENGTH - 1).replace(/\s+\S*$/, "")}…`;
}

export function getEventSocialImage(event: Pick<Event, "thumbnail">): string {
  return uploadUrl(event.thumbnail) ?? DEFAULT_SOCIAL_IMAGE;
}

/** The type level is the page that collects the type's events. */
export function getEventBreadcrumbs(event: Pick<Event, "id" | "title" | "eventTypeCode" | "eventTypeName">): Breadcrumb[] {
  return [
    { name: "듀잇", path: "/" }, { name: "대외활동·행사", path: "/events" },
    { name: event.eventTypeName, path: eventTypeHref(event.eventTypeCode) },
    { name: event.title, path: `/events/${event.id}` },
  ];
}
