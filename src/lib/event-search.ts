import "server-only";

import { sortEvents, type EventSort } from "./event-landing";
import type { EventFilters, EventSortField } from "./event-query";
import type { Event } from "./schemas/event";
import { createWordSearch } from "./word-search";

/** What else people search for a type of event by. */
const ALSO: Readonly<Record<string, readonly string[]>> = {
  CONFERENCE: ["학회", "심포지엄", "포럼"], SEMINAR: ["특강", "강연"], WEBINAR: ["온라인"], SUPPORTERS: ["기자단", "홍보대사"], CONTEST: ["경진대회"],
};

const searchByWords = createWordSearch<Event>(({ title, hosts, eventTypeCode, eventTypeName }) => ({
  names: [title, ...hosts.map(({ name }) => name), ...eventTypeName.split(/[/·]/), ...ALSO[eventTypeCode] ?? []],
  text: "",
}), /간호(?:대학생|학생|대생)?|대학생|대외활동|활동|행사|모집|신청/g);

const SORTS: Partial<Record<EventSortField, EventSort>> = { START_DATE: "start", RECRUITMENT_DEADLINE: "deadline" };

/**
 * The events that fit what was asked for. The API looks for a keyword as it stands, in the
 * title and the hosts' names only: "온라인 보수교육" finds nothing there.
 */
export function findEvents(events: readonly Event[], { searchKeyword, types, hostId, field }: Omit<EventFilters, "statusGroup">, now = new Date()): Event[] {
  const fitting = events.filter((event) => (types.length === 0 || types.includes(event.eventTypeCode)) && (hostId == null || event.hosts.some(({ id }) => id === hostId)));
  const found = searchByWords(sortEvents(fitting, "newest", now), searchKeyword);
  if (field === "VIEW_COUNT") return found.sort((a, b) => b.viewCount - a.viewCount || b.id - a.id);
  const sort = SORTS[field];
  return sort ? sortEvents(found, sort, now) : found;
}
