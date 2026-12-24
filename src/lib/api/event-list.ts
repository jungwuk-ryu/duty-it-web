import "server-only";

import type { EventPageRequest } from "../event-query";
import { findEvents } from "../event-search";
import type { EventResponse } from "../schemas/events-response";
import { getEventMarket } from "./event-market";
import { fetchEvents } from "./events";

const PAGE_SIZE = 12;

/** A page of the list. A search among what is not over yet is answered here, and its cursor is a number. */
export async function fetchEventList({ cursor, ...filters }: EventPageRequest): Promise<EventResponse> {
  if (!filters.searchKeyword || filters.statusGroup !== "ACTIVE") return fetchEvents({ ...filters, cursor, size: PAGE_SIZE });
  const found = findEvents((await getEventMarket()).events, filters);
  const start = Number(/^\d{1,5}$/.exec(cursor ?? "")?.[0] ?? 0);
  const content = found.slice(start, start + PAGE_SIZE);
  const hasNext = found.length > start + PAGE_SIZE;
  return { content, pageInfo: { hasNext, nextCursor: hasNext ? String(start + PAGE_SIZE) : null, pageSize: content.length } };
}
