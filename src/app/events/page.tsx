import EventsResults from "@/src/components/EventsResults";
import EventCategoryExplore from "@/src/components/EventCategoryExplore";
import {
    EventsFetchError,
    fetchEvents,
} from "@/src/lib/api/events";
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
import { getEventsListMetadata } from "@/src/lib/list-seo";
import eventStyles from "@/src/components/ui/event-item.module.css";

const PAGE_SIZE = 12;
// Re-enable ALL when the public events API supports statusGroup=ALL.
const FILTER_STATUS_GROUP_OPTIONS = PUBLIC_STATUS_GROUP_OPTIONS.filter((value) => value !== "ALL");

type Props = { searchParams: Promise<EventSearchParams> };

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
    const [params, catalog] = await Promise.all([searchParams, getEventTypeCatalog()]);
    return getEventsListMetadata(params, knownTypeCodes(catalog));
}

export default async function EventsPage({ searchParams }: Props) {
    const [resolvedSearchParams, catalog] = await Promise.all([searchParams, getEventTypeCatalog()]);
    const cursor = getCursor(resolvedSearchParams);
    const filters = getEventFilters(resolvedSearchParams, knownTypeCodes(catalog));
    const events = await fetchEventsSafely(filters, cursor);
    if (events == null) redirect(getEventsHref(filters, null));

    const initialRequest = {
        ...filters,
        cursor,
    };

    return (
        <div className={eventStyles.page}>
            <EventsResults
                key={`${isEventListView(resolvedSearchParams)}:${getEventsHref(initialRequest, initialRequest.cursor)}`}
                categoryExplore={<EventCategoryExplore types={catalog.types} />}
                initialData={events}
                initialIsListView={isEventListView(resolvedSearchParams)}
                initialRequest={initialRequest}
                referenceDate={new Date().toISOString()}
                sortOptions={SORT_OPTIONS}
                statusOptions={FILTER_STATUS_GROUP_OPTIONS.map((value) => ({
                    value,
                    label: EventStatusGroupLabel[value],
                }))}
                typeOptions={catalog.types.map((type) => ({ value: type.code, label: type.name }))}
                typeOptionsListed={catalog.live}
            />
        </div>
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
