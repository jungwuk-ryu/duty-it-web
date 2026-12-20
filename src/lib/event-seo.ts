import { EventStatusLabel } from "./event-labels";
import { formatEventDateTime, formatEventPeriod } from "./event-detail";
import type { Event } from "./schemas/event";
import { isHttpUrl } from "./url";
import { eventTypeHref } from "./event-types";
import { DEFAULT_SOCIAL_IMAGE, SITE_ORIGIN } from "./seo";
export { serializeJsonLd } from "./seo";

export function getEventCanonicalUrl(eventId: number): string {
  return `${SITE_ORIGIN}/events/${eventId}`;
}

export function getEventMetadataDescription(event: Event): string {
  const schedule = event.startAt ? ` 행사 일시 ${formatEventPeriod(event.startAt, event.endAt)}.` : "";
  const deadline = event.recruitmentEndAt
    ? `신청 마감 ${formatEventDateTime(event.recruitmentEndAt)}`
    : "신청 일정은 주최 페이지에서 확인";

  return `${event.title} · ${event.eventTypeName} · ${EventStatusLabel[event.eventStatus]} · ${event.host.name} 주최.${schedule} ${deadline}.`;
}

export function getEventKeywords(event: Event): string[] {
  return [event.title, event.host.name, event.eventTypeName, EventStatusLabel[event.eventStatus], "간호 행사"];
}

export function getEventSocialImage(event: Event): string {
  return event.thumbnail && isHttpUrl(event.thumbnail) ? event.thumbnail : DEFAULT_SOCIAL_IMAGE;
}

export function getEventPageStructuredData(event: Event) {
  // Google Event rich results require a real physical Place and postal address.
  // The public event API does not expose trustworthy location data yet, so only
  // emit valid breadcrumb markup instead of fabricating an invalid Event item.
  // The type level is the page the detail's type tag links to.
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "듀잇", item: `${SITE_ORIGIN}/` },
      { "@type": "ListItem", position: 2, name: "대외활동·행사", item: `${SITE_ORIGIN}/events` },
      { "@type": "ListItem", position: 3, name: event.eventTypeName, item: `${SITE_ORIGIN}${eventTypeHref(event.eventTypeCode)}` },
      { "@type": "ListItem", position: 4, name: event.title, item: getEventCanonicalUrl(event.id) },
    ],
  };
}
