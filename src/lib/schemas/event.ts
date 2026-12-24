import { z } from "zod";
import { HostSchema, type Host } from "./host";
import { EventTypeFieldsSchema, resolveEventType } from "./event-type";
import { isHttpUrl } from "../url";
import { EventStatusGroupSchema, EventStatusSchema } from "./event-status";
import { listOfReadable } from "./list";

const LOCAL_DATE_TIME_WITHOUT_OFFSET = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?$/;

const KstDateTimeSchema = z.preprocess((value) => {
    if (typeof value !== "string") return value;
    return LOCAL_DATE_TIME_WITHOUT_OFFSET.test(value) ? new Date(`${value}+09:00`) : value;
}, z.coerce.date());

// Contests and supporters programmes have no event period of their own: null.
export const EventDateTimeSchema = KstDateTimeSchema.nullable();

export const EventSchema = z.object({
    "id": z.number(),
    "title": z.string(),
    // 공모전·서포터즈처럼 행사 기간 없이 모집 기간만 있는 행사는 null
    "startAt": EventDateTimeSchema,
    "endAt": EventDateTimeSchema,
    "recruitmentStartAt": EventDateTimeSchema,
    "recruitmentEndAt": EventDateTimeSchema,
    "uri": z.url().refine(isHttpUrl, {
        message: "Event URI must use http or https.",
    }),
    "thumbnail": z.string().nullable(),
    ...EventTypeFieldsSchema,
    "eventStatus": EventStatusSchema,
    "eventStatusGroup": EventStatusGroupSchema,
    // Everyone who runs it. `host` is the first of them, for apps from before events could have several.
    "hosts": z.array(HostSchema).nullish(),
    "host": HostSchema.nullish(),
    "viewCount": z.number(),
    "isBookmarked": z.boolean(),
    // Optional until the public events API exposes content timestamps.
    "createdAt": z.string().nullish(),
    "updatedAt": z.string().nullish(),
}).transform(({ hosts, host, ...event }, context) => {
    const all: Host[] = hosts?.length ? hosts : host ? [host] : [];
    if (all.length === 0) {
        context.addIssue({ code: "custom", path: ["hosts"], message: "An event needs a host." });
        return z.NEVER;
    }
    return resolveEventType({ ...event, hosts: all, host: all[0] });
});
export type Event = z.infer<typeof EventSchema>;

export const EventListSchema = listOfReadable(EventSchema);
