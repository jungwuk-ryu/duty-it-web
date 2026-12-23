import { normalizeEventTypeCodes } from "@/src/lib/event-types";

export const EVENT_SORT_FIELDS = [
    "CREATED_AT",
    "START_DATE",
    "RECRUITMENT_DEADLINE",
    "VIEW_COUNT",
] as const;

export type EventSortField = typeof EVENT_SORT_FIELDS[number];

export const PUBLIC_STATUS_GROUP_OPTIONS = [
    "ALL",
    "ACTIVE",
    "FINISHED",
] as const;

export type EventStatusFilter = typeof PUBLIC_STATUS_GROUP_OPTIONS[number];

export type EventFilters = {
    field: EventSortField;
    hostId: number | null;
    searchKeyword: string;
    statusGroup: EventStatusFilter;
    // Type codes from DuIt's list (GET /api/v1/event-types), sorted.
    types: string[];
};

export type EventPageRequest = EventFilters & {
    cursor: string | null;
};

export type EventSearchParams = {
    view?: string | string[] | null;
    cursor?: string | string[] | null;
    field?: string | string[] | null;
    q?: string | string[] | null;
    searchKeyword?: string | string[] | null;
    statusGroup?: string | string[] | null;
    types?: string | string[] | null;
    hostId?: string | string[] | null;
};

export const SORT_OPTIONS = [
    { value: "CREATED_AT", label: "최신 등록순" },
    { value: "START_DATE", label: "시작 임박순" },
    { value: "RECRUITMENT_DEADLINE", label: "모집 마감순" },
    { value: "VIEW_COUNT", label: "인기순" },
] as const satisfies readonly { value: EventSortField; label: string }[];

const EVENT_SORT_FIELD_SET = new Set<string>(EVENT_SORT_FIELDS);
const PUBLIC_STATUS_GROUP_SET = new Set<string>(PUBLIC_STATUS_GROUP_OPTIONS);

// `knownTypes`: DuIt's current type codes; a code it does not list is dropped.
export function getEventFilters(searchParams: EventSearchParams, knownTypes?: ReadonlySet<string>): EventFilters {
    return {
        field: getEventSortField(searchParams),
        hostId: getHostId(searchParams),
        searchKeyword: getSearchKeyword(searchParams),
        statusGroup: getStatusGroup(searchParams),
        types: getEventTypes(searchParams, knownTypes),
    };
}

export function getEventPageRequest(searchParams: EventSearchParams, knownTypes?: ReadonlySet<string>): EventPageRequest {
    return {
        ...getEventFilters(searchParams, knownTypes),
        cursor: getCursor(searchParams),
    };
}

export function getEventPageRequestFromUrlSearchParams(searchParams: URLSearchParams, knownTypes?: ReadonlySet<string>): EventPageRequest {
    const params: EventSearchParams = {};

    for (const key of ["cursor", "field", "q", "searchKeyword", "statusGroup", "types", "hostId"] as const) {
        const values = searchParams.getAll(key);
        if (values.length === 1) {
            params[key] = values[0];
        } else if (values.length > 1) {
            params[key] = values;
        }
    }

    return getEventPageRequest(params, knownTypes);
}

export function getCursor(searchParams: EventSearchParams): string | null {
    const cursor = getFirstValue(searchParams.cursor)?.trim();
    return cursor ? cursor.slice(0, 512) : null;
}

export function getSortLabel(field: EventSortField): string {
    return SORT_OPTIONS.find((option) => option.value === field)?.label ?? "최신 등록순";
}

export function getEventsHref(filters: EventFilters, cursor: string | null): string {
    const query = getEventsSearchParams(filters, cursor).toString();
    return query ? `/events?${query}` : "/events?view=list";
}

/** The list of everything one host has open. */
export function getHostEventsHref(hostId: number): string {
    return `/events?view=list&hostId=${hostId}`;
}

export function isEventListView(searchParams: EventSearchParams): boolean {
    return getFirstValue(searchParams.view) === "list"
        || ["cursor", "field", "q", "searchKeyword", "statusGroup", "types", "hostId"].some(
            (key) => Boolean(getFirstValue(searchParams[key as keyof EventSearchParams])?.trim()),
        );
}

export function getEventsSearchParams(filters: EventFilters, cursor: string | null): URLSearchParams {
    const params = new URLSearchParams();
    if (filters.field !== "CREATED_AT") params.set("field", filters.field);
    if (filters.searchKeyword !== "") params.set("q", filters.searchKeyword);
    if (filters.statusGroup !== "ACTIVE") params.set("statusGroup", filters.statusGroup);
    if (filters.types.length > 0) params.set("types", normalizeEventTypeCodes(filters.types).join(","));
    if (filters.hostId != null) params.set("hostId", `${filters.hostId}`);
    if (cursor != null) params.set("cursor", cursor);
    return params;
}

function getEventSortField(searchParams: EventSearchParams): EventSortField {
    const field = getFirstValue(searchParams.field);
    return field != null && EVENT_SORT_FIELD_SET.has(field) ? field as EventSortField : "CREATED_AT";
}

function getSearchKeyword(searchParams: EventSearchParams): string {
    const keyword = getFirstValue(searchParams.q) ?? getFirstValue(searchParams.searchKeyword) ?? "";
    return keyword.trim().slice(0, 80);
}

function getHostId(searchParams: EventSearchParams): number | null {
    const hostId = getFirstValue(searchParams.hostId)?.trim();
    if (hostId == null || !/^[1-9]\d{0,15}$/.test(hostId)) return null;

    const parsedHostId = Number(hostId);
    return Number.isSafeInteger(parsedHostId) ? parsedHostId : null;
}

function getStatusGroup(searchParams: EventSearchParams): EventStatusFilter {
    const statusGroup = getFirstValue(searchParams.statusGroup);
    return statusGroup != null && PUBLIC_STATUS_GROUP_SET.has(statusGroup)
        ? statusGroup as EventStatusFilter
        : "ACTIVE";
}

function getEventTypes(searchParams: EventSearchParams, knownTypes?: ReadonlySet<string>): string[] {
    return normalizeEventTypeCodes(getValues(searchParams.types).flatMap((value) => value.split(",")), knownTypes);
}

function getFirstValue(value: string | string[] | null | undefined): string | null {
    if (Array.isArray(value)) return value[0] ?? null;
    return value ?? null;
}

function getValues(value: string | string[] | null | undefined): string[] {
    if (Array.isArray(value)) return value;
    return value == null ? [] : [value];
}
