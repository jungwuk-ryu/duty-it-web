// Apart from the volunteer schema, which would bring zod and a table of HTML entities to the browser.

export const WEEKDAYS = ["MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY", "SUNDAY"] as const;
export const TIME_SLOTS = ["MORNING", "AFTERNOON", "EVENING"] as const;

export type Weekday = (typeof WEEKDAYS)[number];
export type TimeSlot = (typeof TIME_SLOTS)[number];
