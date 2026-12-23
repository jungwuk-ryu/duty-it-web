import { createCalendarIcs, getCalendarFilename, getGoogleCalendarUrl as getGoogleUrl, type CalendarEntry } from "./calendar";

export interface EventCalendarInput {
  eventId: number;
  title: string;
  hostName: string;
  startAt: Date;
  endAt: Date | null;
  eventUrl: string;
}

function toEntry({ eventId, title, hostName, startAt, endAt, eventUrl }: EventCalendarInput): CalendarEntry {
  return { uid: `event-${eventId}`, title, details: [`주최: ${hostName}`, "행사 상세:"], url: eventUrl, start: startAt, end: endAt };
}

export function createEventCalendarIcs(input: EventCalendarInput, now = new Date()): string {
  return createCalendarIcs([toEntry(input)], now);
}

export function getGoogleCalendarUrl(input: EventCalendarInput): string {
  return getGoogleUrl(toEntry(input));
}

export function getEventCalendarFilename(title: string): string {
  return getCalendarFilename(title, "듀잇 행사");
}
