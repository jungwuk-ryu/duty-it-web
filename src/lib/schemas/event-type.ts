import { z } from "zod";
import { fallbackEventTypeName } from "../event-types";

// An event's type as DuIt sends it. `eventType` is one of the eleven original
// types (for old apps, a type DuIt added later appears as the original type it
// stands in for); `eventTypeCode` and `eventTypeName` name the actual type.
// A DuIt server older than the type catalog sends only `eventType`.
export const EventTypeFieldsSchema = {
    eventType: z.string().catch("ETC"),
    eventTypeCode: z.string().nullish(),
    eventTypeName: z.string().nullish(),
};

export type EventTypeFields = {
    eventType: string;
    eventTypeCode?: string | null;
    eventTypeName?: string | null;
};

// The actual code and DuIt's name, falling back to the original type.
export function resolveEventType<T extends EventTypeFields>({ eventTypeCode, eventTypeName, ...rest }: T) {
    const code = eventTypeCode?.trim() || rest.eventType;
    return { ...rest, eventTypeCode: code, eventTypeName: eventTypeName?.trim() || fallbackEventTypeName(code) };
}
