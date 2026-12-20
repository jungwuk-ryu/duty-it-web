import type { EventTypeInfo } from "./event-types";
import { eventTypeHeading, eventTypeHref } from "./event-types";
import { getEventCanonicalUrl } from "./event-seo";
import type { Event } from "./schemas/event";
import { SITE_ORIGIN } from "./seo";
import { WEBSITE_ID } from "./site-info";

// DuIt's types as one vocabulary; each type page describes one term of it.
export const EVENT_TYPE_SET_ID = `${SITE_ORIGIN}/events#event-types`;

export function getEventTypeCanonicalUrl(code: string): string {
  return `${SITE_ORIGIN}${eventTypeHref(code)}`;
}

export function getEventTypePageTitle(type: EventTypeInfo): string {
  return `${eventTypeHeading(type)} 일정·모집 | 듀잇`;
}

// DuIt's definition first: it answers "what is this type" in one sentence.
// A definition an administrator wrote without a final period still ends
// before the invitation.
export function getEventTypeMetadataDescription(type: EventTypeInfo): string {
  const invitation = `간호사·간호대학생을 위한 ${type.name} 일정과 주최기관, 신청 기간을 듀잇에서 확인하세요.`;
  const definition = type.description.trim();
  if (!definition) return invitation;
  return `${/[.!?。]$/u.test(definition) ? definition : `${definition}.`} ${invitation}`;
}

export function getEventTypePageStructuredData(type: EventTypeInfo, events: readonly Pick<Event, "id" | "title">[]) {
  const url = getEventTypeCanonicalUrl(type.code);
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "CollectionPage", "@id": `${url}#page`, url, inLanguage: "ko-KR",
        name: `${eventTypeHeading(type)} 일정·모집`, description: getEventTypeMetadataDescription(type),
        isPartOf: { "@id": WEBSITE_ID }, about: { "@id": `${url}#type` },
        breadcrumb: { "@id": `${url}#breadcrumb` }, mainEntity: { "@id": `${url}#events` },
      },
      {
        "@type": "DefinedTerm", "@id": `${url}#type`, url, name: type.name, termCode: type.code,
        ...(type.description ? { description: type.description } : {}),
        inDefinedTermSet: { "@type": "DefinedTermSet", "@id": EVENT_TYPE_SET_ID, name: "듀잇 행사 유형", url: `${SITE_ORIGIN}/events` },
      },
      {
        "@type": "ItemList", "@id": `${url}#events`, name: `모집 중인 ${type.name}`, numberOfItems: events.length,
        itemListElement: events.map((event, index) => ({
          "@type": "ListItem", position: index + 1, url: getEventCanonicalUrl(event.id), name: event.title,
        })),
      },
      {
        "@type": "BreadcrumbList", "@id": `${url}#breadcrumb`,
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "듀잇", item: `${SITE_ORIGIN}/` },
          { "@type": "ListItem", position: 2, name: "대외활동·행사", item: `${SITE_ORIGIN}/events` },
          { "@type": "ListItem", position: 3, name: type.name, item: url },
        ],
      },
    ],
  };
}
