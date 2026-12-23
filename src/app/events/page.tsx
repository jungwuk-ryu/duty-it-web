import EventsResults from "@/src/components/EventsResults";
import { EventsExplore } from "@/src/components/events/EventsExplore";
import {
    EventsFetchError,
    fetchEvents,
} from "@/src/lib/api/events";
import { getEventMarketSoon } from "@/src/lib/api/event-market";
import { loadShareImage } from "@/src/lib/api/share-card";
import {
    PUBLIC_STATUS_GROUP_OPTIONS,
    SORT_OPTIONS,
    getCursor,
    getEventFilters,
    getEventsHref,
    isEventListView,
    type EventFilters,
    type EventSearchParams,
} from "@/src/lib/event-query";
import { EventStatusGroupLabel } from "@/src/lib/event-labels";
import { getEventTypeCatalog } from "@/src/lib/api/event-types";
import { Metadata } from "next";
import { redirect } from "next/navigation";
import { getEventsPageStructuredData } from "@/src/lib/event-type-seo";
import { getEventsListMetadata } from "@/src/lib/list-seo";
import { serializeJsonLd } from "@/src/lib/seo";

const PAGE_SIZE = 12;
// Re-enable ALL when the public events API supports statusGroup=ALL.
const FILTER_STATUS_GROUP_OPTIONS = PUBLIC_STATUS_GROUP_OPTIONS.filter((value) => value !== "ALL");

type Props = { searchParams: Promise<EventSearchParams> };

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
    const [params, catalog, image] = await Promise.all([searchParams, getEventTypeCatalog(), loadShareImage("/events")]);
    return getEventsListMetadata(params, knownTypeCodes(catalog), image);
}

export default async function EventsPage({ searchParams }: Props) {
    const [resolvedSearchParams, catalog] = await Promise.all([searchParams, getEventTypeCatalog()]);
    const cursor = getCursor(resolvedSearchParams);
    const filters = getEventFilters(resolvedSearchParams, knownTypeCodes(catalog));
    const isListView = isEventListView(resolvedSearchParams);
    const [events, market] = await Promise.all([fetchEventsSafely(filters, cursor), isListView ? null : getEventMarketSoon()]);
    if (events == null) redirect(getEventsHref(filters, null));

    const now = new Date();
    if (!isListView) {
        return (
            <>
                <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(getEventsPageStructuredData({ types: catalog.types, market, newest: events.content, now })) }} />
                <EventsExplore market={market} newest={events.content} types={catalog.types} now={now} />
            </>
        );
    }
    const initialRequest = { ...filters, cursor };
    return (
        <EventsResults
            key={getEventsHref(initialRequest, cursor)}
            initialData={events}
            initialRequest={initialRequest}
            referenceDate={now.toISOString()}
            sortOptions={SORT_OPTIONS}
            statusOptions={FILTER_STATUS_GROUP_OPTIONS.map((value) => ({ value, label: EventStatusGroupLabel[value] }))}
            typeOptions={catalog.types.map((type) => ({ value: type.code, label: type.name }))}
            typeOptionsListed={catalog.live}
        />
    );
}

// While DuIt's list cannot be read, a filter keeps every well-formed code
// rather than dropping a type the fallback list does not have.
function knownTypeCodes(catalog: Awaited<ReturnType<typeof getEventTypeCatalog>>): ReadonlySet<string> | undefined {
    return catalog.live ? new Set(catalog.types.map((type) => type.code)) : undefined;
}

async function fetchEventsSafely(filters: EventFilters, cursor: string | null): Promise<Awaited<ReturnType<typeof fetchEvents>> | null> {
    try {
        return await fetchEvents({
            cursor,
            field: filters.field,
            hostId: filters.hostId,
            searchKeyword: filters.searchKeyword,
            size: PAGE_SIZE,
            statusGroup: filters.statusGroup,
            types: filters.types,
        });
    } catch (error) {
        if (cursor != null && error instanceof EventsFetchError && error.status === 400) {
            return null;
        }
        throw error;
    }
}
