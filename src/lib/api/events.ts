import "server-only";

import { EVENT_SORT_FIELDS, type EventSortField, type EventStatusFilter } from "@/src/lib/event-query";
import { EventResponse, EventsResponseSchema } from "../schemas/events-response";
import { getEventTypeCatalog } from "./event-types";

export { EVENT_SORT_FIELDS };
export type { EventSortField };

type FetchOptions = {
    cursor?: string | null;
    field?: EventSortField;
    hostId?: number | null;
    searchKeyword?: string | null;
    size?: number;
    statusGroup?: EventStatusFilter;
    // Exact type codes from DuIt's list.
    types?: readonly string[];
}

const API_BASE = process.env.API_BASE!;

export class EventsFetchError extends Error {
    constructor(
        message: string,
        readonly status: number,
        readonly statusText: string,
        readonly responseBody: unknown,
    ) {
        super(message);
        this.name = "EventsFetchError";
    }
}

export async function fetchEvents(opts: FetchOptions = {}, request?: { cache: "no-store"; signal: AbortSignal }): Promise<EventResponse> {
    const {
        cursor = null,
        field = "CREATED_AT",
        hostId = null,
        searchKeyword = null,
        size = 12,
        statusGroup = "ACTIVE",
        types = [],
    } = opts;

    const params = new URLSearchParams({
        bookmarked: "false",
        field,
        size: `${size}`,
        statusGroup,
    });
    if (cursor != null) params.set("cursor", `${cursor}`);
    if (hostId != null) params.set("hostId", `${hostId}`);
    if (types.length > 0) {
        // `typeCodes` matches exactly. A DuIt server without the type list
        // reads only the older `types`, which on a current server also
        // returns the types DuIt added in place of the named original type.
        const { source } = await getEventTypeCatalog();
        params.set(source === "duit" ? "typeCodes" : "types", types.join(","));
    }
    if (searchKeyword != null && searchKeyword.trim() !== "") {
        params.set("searchKeyword", searchKeyword.trim());
    }


    const res = await fetch(`${API_BASE}/v2/events?${params.toString()}`, {
        ...(request ? { cache: request.cache } : { next: { revalidate: 60 } }),
        signal: request?.signal ?? AbortSignal.timeout(15_000),
    });
    if (!res.ok) {
        let responseBody: unknown = null;
        try {
            responseBody = await res.json();
        } catch {
            responseBody = null;
        }

        if (res.status >= 500) {
            console.error("Failed to fetch events", {
                status: res.status,
                statusText: res.statusText,
                responseBody,
            });
        }
        throw new EventsFetchError("Failed to fetch events", res.status, res.statusText, responseBody);
    }
    
    const json = await res.json();
    const parsed = EventsResponseSchema.safeParse(json);
    if (!parsed.success) {
        console.error(parsed.error.issues);
        throw new Error("Failed to parse events response!");
    }

    return parsed.data;
}

// The types that have a public event, open or finished: a type's page is
// indexed from its first event on. Fails when DuIt could not be asked about
// every type.
export async function fetchTypesWithPublicEvents(codes: readonly string[]): Promise<ReadonlySet<string>> {
    const found = await Promise.all(codes.map(async (code) => {
        const active = await fetchEvents({ statusGroup: "ACTIVE", types: [code], size: 1 });
        if (active.content.length > 0) return code;
        const finished = await fetchEvents({ statusGroup: "FINISHED", types: [code], size: 1 });
        return finished.content.length > 0 ? code : null;
    }));
    return new Set(found.filter((code) => code !== null));
}
