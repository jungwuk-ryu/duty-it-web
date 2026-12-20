import { z } from "zod";
import { HostSchema } from "./host";
import { EventTypeFieldsSchema, resolveEventType } from "./event-type";
import { isHttpUrl } from "../url";
import { EventStatusGroupSchema, EventStatusSchema } from "./event-status";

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
    "host": HostSchema,
    "viewCount": z.number(),
    "isBookmarked": z.boolean(),
    // Optional until the public events API exposes content timestamps.
    "createdAt": z.string().nullish(),
    "updatedAt": z.string().nullish(),
}).transform(resolveEventType);
export type Event = z.infer<typeof EventSchema>;

export const EventListSchema = z.array(EventSchema);
