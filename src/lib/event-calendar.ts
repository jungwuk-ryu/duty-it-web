import type { CalendarEntry } from "./calendar";
import { momentOf } from "./event-schedule";
import type { Event } from "./schemas/event";
import { SITE_ORIGIN } from "./seo";

/** What to put in a calendar for an event: the last day to apply and the event itself, as long as they lie ahead. */
export function getEventCalendarEntries(
  { id, title, hosts, startAt, endAt, recruitmentEndAt }: Pick<Event, "id" | "title" | "hosts" | "startAt" | "endAt" | "recruitmentEndAt">,
  now = new Date(),
): (CalendarEntry & { name: string })[] {
  const url = `${SITE_ORIGIN}/events/${id}`;
  const hostLine = `주최: ${hosts.map(({ name }) => name).join(", ")}`;
  const entries = [];

  const deadline = momentOf(recruitmentEndAt);
  if (deadline && recruitmentEndAt! > now) {
    entries.push({
      name: "신청 마감", uid: `event-${id}-deadline`, title: `[신청 마감] ${title}`, details: [hostLine, "신청은 주최 페이지의 안내를 따라 주세요."], url,
      start: deadline.minute == null ? deadline.day : recruitmentEndAt!,
    });
  }
  const start = momentOf(startAt);
  if (start && startAt! > now) {
    const end = endAt && endAt > startAt! ? endAt : null;
    entries.push({
      name: "행사", uid: `event-${id}`, title, details: [hostLine], url,
      // A day whose hours are not known, or several whole days.
      ...(start.minute == null ? { start: start.day, end: end && momentOf(end)!.day } : { start: startAt!, end }),
    });
  }
  return entries;
}
