import { describeEvents, getEventsDescription, openEvents, sortEvents, summarizeEvents, type EventsSummary } from "./event-landing";
import type { EventTypeInfo } from "./event-types";
import { compactEventTypeName, eventTypeHeading, eventTypeHref } from "./event-types";
import { getEventCanonicalUrl } from "./event-seo";
import { EVENTS_BREADCRUMBS, EVENTS_PAGE_DESCRIPTION, EVENTS_PAGE_HEADING } from "./list-seo";
import type { Event } from "./schemas/event";
import { getBreadcrumbList, SITE_ORIGIN, type Breadcrumb } from "./seo";
import { WEBSITE_ID } from "./site-info";

/** DuIt's types as one vocabulary, told on the overview; each type page is about one term of it. */
export const EVENT_TYPE_SET_ID = `${SITE_ORIGIN}/events#event-types`;
const EVENT_TYPE_SET = { "@type": "DefinedTermSet", "@id": EVENT_TYPE_SET_ID, name: "듀잇 행사 유형", url: `${SITE_ORIGIN}/events` };
/** How many events a list tells search engines of. */
const LISTED = 30;

export function getEventTypeCanonicalUrl(code: string): string {
  return `${SITE_ORIGIN}${eventTypeHref(code)}`;
}

export function getEventTypePageTitle(type: EventTypeInfo): string {
  return `${eventTypeHeading(type)} 일정·모집 | 듀잇`;
}

export function getEventTypeBreadcrumbs(type: EventTypeInfo): Breadcrumb[] {
  return [...EVENTS_BREADCRUMBS, { name: compactEventTypeName(type.name), path: eventTypeHref(type.code) }];
}

/** What is open now, then what the type is in DuIt's own words. */
export function getEventTypeMetadataDescription(type: EventTypeInfo, summary: EventsSummary, readAt: Date): string {
  const [facts, ...invitation] = getEventsDescription(eventTypeHeading(type), summary, readAt).split(/(?= 일정과 )/);
  const definition = /^.*?[.!?。](?=\s|$)/u.exec(type.description.trim())?.[0] ?? type.description.trim();
  if (!definition) return [facts, ...invitation].join("");
  // One an administrator wrote without a final period still ends before the next sentence.
  return `${facts} ${/[.!?。]$/u.test(definition) ? definition : `${definition}.`}${invitation.join("")}`;
}

function listItems(events: readonly Pick<Event, "id" | "title">[]) {
  return events.map((event, index) => ({ "@type": "ListItem", position: index + 1, url: getEventCanonicalUrl(event.id), name: event.title }));
}

/** `page` is of all those of the type that are open, `total`. */
export function getEventTypePageStructuredData({ type, page, total, description, readAt }: {
  type: EventTypeInfo; page: readonly Pick<Event, "id" | "title">[]; total: number; description: string; readAt: Date;
}) {
  const url = getEventTypeCanonicalUrl(type.code);
  const { "@context": context, ...breadcrumb } = getBreadcrumbList(getEventTypeBreadcrumbs(type));
  return {
    "@context": context,
    "@graph": [
      {
        "@type": "CollectionPage", "@id": `${url}#page`, url, inLanguage: "ko-KR",
        name: `${eventTypeHeading(type)} 일정·모집`, description, dateModified: readAt.toISOString(),
        isPartOf: { "@id": WEBSITE_ID }, about: { "@id": `${url}#type` },
        breadcrumb: { "@id": `${url}#breadcrumb` }, mainEntity: { "@id": `${url}#events` },
      },
      {
        "@type": "DefinedTerm", "@id": `${url}#type`, url, name: type.name, termCode: type.code,
        ...(type.description ? { description: type.description } : {}),
        inDefinedTermSet: EVENT_TYPE_SET,
      },
      { "@type": "ItemList", "@id": `${url}#events`, name: `신청할 수 있는 ${eventTypeHeading(type)}`, numberOfItems: total, itemListElement: listItems(page) },
      { ...breadcrumb, "@id": `${url}#breadcrumb` },
    ],
  };
}

/** The overview: every type with what it means, and the events one has to apply for first. */
export function getEventsPageStructuredData({ types, market, newest, now }: {
  types: readonly EventTypeInfo[];
  /** Null while the events are still being read. */
  market: { events: Event[]; readAt: Date } | null;
  newest: readonly Event[]; now: Date;
}) {
  const url = `${SITE_ORIGIN}/events`;
  const open = market && openEvents(market.events, now);
  const { "@context": context, ...breadcrumb } = getBreadcrumbList(EVENTS_BREADCRUMBS);
  return {
    "@context": context,
    "@graph": [
      {
        "@type": "CollectionPage", "@id": `${url}#page`, url, inLanguage: "ko-KR", name: EVENTS_PAGE_HEADING,
        description: open && market ? describeEvents("대외활동·행사", summarizeEvents(open, now), market.readAt).join(" ") : EVENTS_PAGE_DESCRIPTION,
        ...(market ? { dateModified: market.readAt.toISOString() } : {}), isPartOf: { "@id": WEBSITE_ID },
        breadcrumb: { "@id": `${url}#breadcrumb` }, mainEntity: { "@id": `${url}#events` }, about: { "@id": EVENT_TYPE_SET_ID },
      },
      {
        "@type": "ItemList", "@id": `${url}#events`, name: "신청할 수 있는 대외활동·행사", ...(open ? { numberOfItems: open.length } : {}),
        itemListElement: listItems(open ? sortEvents(open, "deadline", now).slice(0, LISTED) : newest),
      },
      {
        ...EVENT_TYPE_SET,
        hasDefinedTerm: types.map(({ code, name, description }) => {
          const page = getEventTypeCanonicalUrl(code);
          return { "@type": "DefinedTerm", "@id": `${page}#type`, url: page, name, termCode: code, ...(description ? { description } : {}) };
        }),
      },
      { ...breadcrumb, "@id": `${url}#breadcrumb` },
    ],
  };
}
