// DuIt manages event types (GET /api/v1/event-types): administrators add,
// rename, reorder and delete them. This module holds only what client and
// server code share; the catalog itself is read on the server
// (src/lib/api/event-types.ts) and passed down or fetched from
// /api/event-types.

export type EventTypeOption = { code: string; name: string };
export type EventTypeInfo = EventTypeOption & { description: string; displayOrder: number };

// DuIt's rule for type codes (duit_server EventType.CODE_PATTERN).
export const EVENT_TYPE_CODE_PATTERN = /^[A-Z][A-Z0-9_]{1,29}$/;
export const MAX_EVENT_TYPE_FILTERS = 30;

// DuIt's eleven original types with the names DuIt seeds them with. They name
// an event only when DuIt's answer carries no name (a server older than the
// type catalog); DuIt's own name always takes precedence.
export const SEED_EVENT_TYPE_NAMES: Readonly<Record<string, string>> = {
    CONFERENCE: "컨퍼런스/학술대회",
    SEMINAR: "세미나",
    WEBINAR: "웨비나",
    WORKSHOP: "워크숍",
    CONTEST: "공모전",
    CONTINUING_EDUCATION: "보수교육",
    EDUCATION: "교육",
    VOLUNTEER: "봉사",
    TRAINING: "연수",
    SUPPORTERS: "서포터즈",
    ETC: "기타",
};

export function isEventTypeCode(value: string): boolean {
    return EVENT_TYPE_CODE_PATTERN.test(value);
}

export function fallbackEventTypeName(code: string): string {
    return SEED_EVENT_TYPE_NAMES[code] ?? "기타";
}

// Narrow places (event cards) show a shorter form of DuIt's own seed name.
// A renamed type shows DuIt's name as it is.
const COMPACT_NAMES: Readonly<Record<string, string>> = { "컨퍼런스/학술대회": "학술대회" };
export function compactEventTypeName(name: string): string {
    return COMPACT_NAMES[name] ?? name;
}

// Type pages live at /events/types/<slug>. Codes never contain "-" and slugs
// never contain "_", so the mapping is one-to-one, and a code never changes
// after DuIt creates it, so a type's address stays stable when it is renamed.
export function eventTypeSlug(code: string): string {
    return code.toLowerCase().replace(/_/g, "-");
}

// The code an address names, and whether the address is the type's own one
// (a link written as /events/types/CONTINUING_EDUCATION redirects to it).
export function parseEventTypeSlug(slug: string): { code: string; canonical: boolean } | null {
    const code = slug.trim().toUpperCase().replace(/-/g, "_");
    return isEventTypeCode(code) ? { code, canonical: slug === eventTypeSlug(code) } : null;
}

export function eventTypeHref(code: string): string {
    return `/events/types/${eventTypeSlug(code)}`;
}

// Whom a type is for, where people look for it that way.
const LOOKED_FOR_BY: Readonly<Record<string, string>> = { SUPPORTERS: "간호대학생", CONTINUING_EDUCATION: "간호사", INTERNSHIP: "간호사" };

// The page heading and title for a type: "간호 봉사", "간호사 보수교육", but
// "기타 간호 행사" for the catch-all type.
export function eventTypeHeading({ code, name }: EventTypeOption): string {
    return code === "ETC" ? `${name} 간호 행사` : `${LOOKED_FOR_BY[code] ?? "간호"} ${compactEventTypeName(name)}`;
}

// Type filters from a URL or request: well-formed codes only, each once, in a
// stable order so equal filters have one address. With `known`, codes DuIt
// does not list are dropped.
export function normalizeEventTypeCodes(values: Iterable<string>, known?: ReadonlySet<string>): string[] {
    const codes = new Set<string>();
    for (const value of values) {
        const code = value.trim();
        if (!isEventTypeCode(code) || (known && !known.has(code))) continue;
        codes.add(code);
        if (codes.size >= MAX_EVENT_TYPE_FILTERS) break;
    }
    return [...codes].sort();
}
